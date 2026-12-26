// EC8: how many storage slots of RootRegistry did the day-2 transaction turn from zero to non-zero?
// Reads the 950 bitmap words and the five fixed/round slots at block N-1 and N. Read-only.
// Also tries debug_traceTransaction, and prints what the node answers.
const { ethers, retry } = require('./lib');
const REGISTRY = '0xC7848D47591055d4FE93468b0e2Fb0590F8C91aa';
const TX = process.argv[2] ?? '0x4b919c6c8bd8b753238f7644b8608c3ddf50c4962c46c295be0223786f4cd997';
const VERSION = Number(process.argv[3] ?? 3);
const { abi } = require('./lib');
const p = new ethers.JsonRpcProvider(process.env.RPC_URL, undefined, { batchMaxCount: 50 });
const coder = ethers.AbiCoder.defaultAbiCoder();
const mapSlot = (key, slot) => ethers.keccak256(coder.encode(['uint256', 'uint256'], [key, slot]));
// storage layout (OZ AccessControl occupies slot 0): 1 latestRoot, 2 lastUpdatedAt, 3 rootVersion, 4 rootHistory, 5 authorityInstitute, 6 revoked._data
(async () => {
  const tx = await p.getTransaction(TX);
  const ids = [...new ethers.Interface(abi('RootRegistry')).parseTransaction({ data: tx.data }).args.propertyIds];
  const words = [...new Set(ids.map((i) => i >> 8n))];
  const slots = [...words.map((w) => ['bitmap', mapSlot(w, 6)]), ['rootHistory', mapSlot(VERSION, 4)], ['latestRoot', ethers.toBeHex(1, 32)], ['lastUpdatedAt', ethers.toBeHex(2, 32)], ['rootVersion', ethers.toBeHex(3, 32)]];
  const tally = {};
  for (let i = 0; i < slots.length; i += 50)
    await Promise.all(slots.slice(i, i + 50).map(async ([kind, s]) => {
      const [before, after] = await Promise.all([tx.blockNumber - 1, tx.blockNumber].map((b) => retry(() => p.getStorage(REGISTRY, s, b))));
      const k = `${kind}: ${BigInt(before) === 0n ? 'zero' : 'non-zero'} -> ${BigInt(after) === 0n ? 'zero' : 'non-zero'}`;
      tally[k] = (tally[k] ?? 0) + 1;
    }));
  console.log(JSON.stringify({ readAt: new Date().toISOString(), tx: TX, block: tx.blockNumber, slotsRead: slots.length, tally }, null, 1));
  try {
    const t = await p.send('debug_traceTransaction', [TX, { tracer: 'prestateTracer', tracerConfig: { diffMode: true } }]);
    console.log('debug_traceTransaction: available, accounts', Object.keys(t.post ?? {}).length);
  } catch (e) { console.log('debug_traceTransaction: refused -', String(e.error?.message ?? e.shortMessage ?? e.code).replaceAll(process.env.RPC_URL, '<SEPOLIA_RPC_URL>').slice(0, 160)); }
  process.exit(0);
})().catch((e) => { console.error(String(e.message).replaceAll(process.env.RPC_URL, '<SEPOLIA_RPC_URL>').slice(0, 400)); process.exit(1); });
