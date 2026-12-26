// Gas of the deployment and of every round, read from the receipts: cd blockchain && node round-gas.js <out dir with month.json, deployment.json>
const fs = require('fs'), path = require('path');
const req = require('module').createRequire(path.join(process.cwd(), 'package.json'));
const { ethers } = req('ethers');
const out = process.argv[2], sepolia = process.env.CHAIN_NETWORK === 'sepolia';
const url = sepolia ? req('dotenv').parse(fs.readFileSync('../.env')).SEPOLIA_RPC_URL : process.env.RPC_URL;
const node = new ethers.JsonRpcProvider(url, undefined, { batchMaxCount: 1 });
// Reads only, so a lost connection is simply asked again.
const p = { send: async (...a) => { for (let i = 0; ; i++) try { return await node.send(...a); } catch (e) { if (i >= 20) throw e; await new Promise((r) => setTimeout(r, 3000)); } } };
(async () => {
  const month = JSON.parse(fs.readFileSync(`${out}/month.json`)), genesis = fs.readFileSync(`${out}/genesis.txt`, 'utf8').match(/BENCH_RESULT (.*)/)[1];
  const rows = [];
  for (const [day, hash] of [[0, JSON.parse(genesis).txHash], ...month.perDay.flatMap((d) => d.txHashes.map((h) => [d.day, h]))]) {
    const [r, t] = [await p.send('eth_getTransactionReceipt', [hash]), await p.send('eth_getTransactionByHash', [hash])];
    const b = await p.send('eth_getBlockByHash', [r.blockHash, false]);
    rows.push({ day, tx: hash, block: Number(r.blockNumber), gasUsed: Number(r.gasUsed), logs: r.logs.length, status: r.status, selector: t.input.slice(0, 10), inputBytes: (t.input.length - 2) / 2,
      effectiveGasPriceWei: BigInt(r.effectiveGasPrice).toString(), baseFeeWei: BigInt(b.baseFeePerGas ?? 0).toString(), feeEth: ethers.formatEther(BigInt(r.gasUsed) * BigInt(r.effectiveGasPrice)), blockGasUsed: Number(b.gasUsed), blockGasLimit: Number(b.gasLimit) });
  }
  // The deployment: walk back from the genesis publish to the block that created the registry.
  const dep = Object.values(JSON.parse(fs.readFileSync(`${out}/deployment.json`)).contracts).map((a) => a.toLowerCase()), from = JSON.parse(fs.readFileSync(`${out}/deployment.json`)).deployer.toLowerCase(), deploy = [];
  for (let n = rows[0].block; n > rows[0].block - 80 && n >= 0 && deploy.filter((d) => d.contract).length < dep.length; n--) {
    const b = await p.send('eth_getBlockByNumber', ['0x' + n.toString(16), true]);
    for (const t of b.transactions) if (t.from.toLowerCase() === from && t.hash !== rows[0].tx) { const r = await p.send('eth_getTransactionReceipt', [t.hash]); deploy.push({ block: n, tx: t.hash, gasUsed: Number(r.gasUsed), contract: r.contractAddress && dep.includes(r.contractAddress.toLowerCase()) ? r.contractAddress : null }); }
  }
  const rounds = rows.slice(1), total = rounds.reduce((a, x) => a + x.gasUsed, 0), contracts = deploy.filter((d) => d.contract);
  const res = { rounds: rounds.length, totalGas: total, minRound: Math.min(...rounds.map((x) => x.gasUsed)), maxRound: Math.max(...rounds.map((x) => x.gasUsed)), allOk: rows.every((x) => x.status === '0x1'), feeEth: rounds.reduce((a, x) => a + Number(x.feeEth), 0), deployContractsGas: contracts.reduce((a, x) => a + x.gasUsed, 0), deployed: contracts.length };
  fs.writeFileSync(`${out}/round-gas.json`, JSON.stringify({ summary: res, rows, deploy: deploy.reverse() }, null, 1)); console.log(JSON.stringify(res)); setTimeout(() => process.exit(0), 300); // leaving at once crashes Node 24 on Windows
})().catch((e) => { console.error(e); process.exit(1); });
