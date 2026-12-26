// EC8: re-read the genesis and the five round transactions of the bench from Sepolia and compare with the database.
//   RPC_URL=... node read-round-txs.js > ../raw/round-txs.json     (read-only)
const fs = require('fs');
const path = require('path');
const { ROOT, ethers, abi, sql, retry } = require('./lib');
const DB = process.env.ROUND_DB ?? 'land_registry_bench_final_sepolia';
const B = path.join(ROOT, 'benchmarks/2026-11-12-hcmc-4.5M-final/data/phase3-sepolia');
const rounds = JSON.parse(fs.readFileSync(path.join(B, 'round-gas.json')));
const bench = JSON.parse(fs.readFileSync(path.join(B, 'sepolia.json.bench')));
const registry = bench.contracts.RootRegistry;
const iface = new ethers.Interface(abi('RootRegistry'));
const provider = new ethers.JsonRpcProvider(process.env.RPC_URL, undefined, { batchMaxCount: 1 });
const rpc = (m, p) => retry(() => provider.send(m, p));
const n = (hex) => (hex == null ? null : Number(BigInt(hex)));
const CPSB = 1530, SLOT = 64 * CPSB; // EIP-8037

(async () => {
  const out = [];
  const usedWords = new Set(); // bitmap words already opened by earlier rounds
  for (const r of rounds) {
    const [rc, tx, block, blockReceipts] = [
      await rpc('eth_getTransactionReceipt', [r.tx]), await rpc('eth_getTransactionByHash', [r.tx]),
      await rpc('eth_getBlockByNumber', [ethers.toQuantity(r.block), false]),
      await rpc('eth_getBlockReceipts', [ethers.toQuantity(r.block)]).catch(() => null),
    ];
    const call = iface.parseTransaction({ data: tx.input });
    const logs = rc.logs.map((l) => ({ ...iface.parseLog(l), address: l.address }));
    const byEvent = {};
    logs.forEach((l) => (byEvent[l.name] = (byEvent[l.name] ?? 0) + 1));
    const rootEv = logs.find((l) => l.name === 'RootPublished').args;
    const revEv = logs.filter((l) => l.name === 'PropertyRevoked').map((l) => l.args);
    const ids = call.args.propertyIds ? [...call.args.propertyIds].map(String) : [];
    const codes = {};
    (call.args.reasonCodes ?? []).forEach((c) => (codes[String(c)] = (codes[String(c)] ?? 0) + 1));
    const words = new Set(ids.map((i) => String(BigInt(i) >> 8n)));
    const newWords = [...words].filter((w) => !usedWords.has(w));
    newWords.forEach((w) => usedWords.add(w));
    const genesis = r.day === 0;
    // genesis fills latestRoot, lastUpdatedAt, rootVersion, rootHistory[1]; later rounds only rootHistory[v] + bitmap words
    const newSlots = (genesis ? 4 : 1) + newWords.length;
    const stateGas = newSlots * SLOT;

    const version = Number(rootEv.version);
    const cs = genesis ? null : sql(DB, `select id,"newRoot",status from change_sets where "txHash"='${r.tx}'`);
    let db = null;
    if (cs) {
      const id = cs[0][0];
      const one = (q) => Number(sql(DB, q)[0][0]);
      const revRows = sql(DB, `select "propertyId","reasonCode","detailHash" from revocations where "changeSetId"=${id} and status='PUBLISHED'`);
      const dbMap = new Map(revRows.map(([p, c, h]) => [p, `${c}|${h}`]));
      db = {
        changeSetId: Number(id), rows: cs.length, status: cs[0][2],
        transfers: one(`select count(*) from transfer_requests where "changeSetId"=${id} and status='PUBLISHED'`),
        issuances: one(`select count(*) from issuance_requests where "changeSetId"=${id} and status='PUBLISHED'`),
        revocations: revRows.length,
        newRootEqualsEvent: BigInt(cs[0][1]) === BigInt(rootEv.newRoot),
        revocationRowsEqualEvents: revEv.length === dbMap.size &&
          revEv.every((e) => dbMap.get(String(e.propertyId)) === `${e.reasonCode}|${e.detailHash}`),
      };
    }
    const receiptKeys = Object.keys(rc).sort(), known = new Set(['blockHash', 'blockNumber', 'contractAddress', 'cumulativeGasUsed', 'effectiveGasPrice', 'from', 'gasUsed', 'logs', 'logsBloom', 'status', 'to', 'transactionHash', 'transactionIndex', 'type']);
    out.push({
      day: r.day, tx: r.tx, status: rc.status, from: rc.from, to: rc.to, toIsBenchRegistry: rc.to.toLowerCase() === registry.toLowerCase(),
      function: call.name, calldataBytes: (tx.input.length - 2) / 2, txGasLimit: n(tx.gas), gasUsed: n(rc.gasUsed),
      receiptFieldsBeyondTheUsual: receiptKeys.filter((k) => !known.has(k)),
      block: { number: n(block.number), timestamp: new Date(n(block.timestamp) * 1000).toISOString(), gasLimit: n(block.gasLimit), headerGasUsed: n(block.gasUsed),
        txCount: block.transactions.length, sumOfReceiptGasUsed: blockReceipts && blockReceipts.reduce((s, x) => s + n(x.gasUsed), 0),
        headerGasUsedIsMultipleOf1530: n(block.gasUsed) % CPSB === 0, hasBlockAccessListHash: 'blockAccessListHash' in block },
      logs: rc.logs.length, logsByEvent: byEvent, allLogsFromRegistry: rc.logs.every((l) => l.address.toLowerCase() === registry.toLowerCase()),
      event: { version, newRoot: rootEv.newRoot, previousRoot: rootEv.previousRoot, publishedBy: rootEv.publishedBy, timestamp: Number(rootEv.timestamp) },
      calldata: { newRootEqualsEvent: call.args.newRoot === rootEv.newRoot, revocations: ids.length, distinctIds: new Set(ids).size, reasonCodes: codes,
        idsEqualEventsInOrder: ids.length === revEv.length && ids.every((i, k) => i === String(revEv[k].propertyId)) },
      derivedEip8037: { distinctBitmapWords: words.size, newBitmapWords: newWords.length, newSlots, stateGas, executionGas: n(rc.gasUsed) - stateGas, executionUnder2e24: n(rc.gasUsed) - stateGas < 2 ** 24 },
      database: db,
      matchesNovemberFile: n(rc.gasUsed) === r.gasUsed && n(block.gasUsed) === r.blockGasUsed && n(block.gasLimit) === r.blockGasLimit && rc.logs.length === r.logs,
    });
    out.length > 1 && (out.at(-1).event.previousRootIsThePriorRound = out.at(-1).event.previousRoot === out.at(-2).event.newRoot);
  }
  const month = JSON.parse(fs.readFileSync(path.join(B, 'month.json')));
  const total = out.filter((o) => o.day).reduce((s, o) => s + o.gasUsed, 0);
  console.log(JSON.stringify({ readAt: new Date().toISOString(), database: DB, registry, rounds: out,
    totalGasFiveRounds: total, monthJsonTotalGas: Number(month.totalGas), totalsEqual: total === Number(month.totalGas) }, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e.shortMessage ?? e.code ?? 'error', String(e.message).replaceAll(process.env.RPC_URL, '<SEPOLIA_RPC_URL>').slice(0, 400)); process.exit(1); });
