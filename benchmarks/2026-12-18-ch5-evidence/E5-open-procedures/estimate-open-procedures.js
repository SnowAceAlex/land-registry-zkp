// Gas of keeping the open procedures on the chain, under the Sepolia rules of the measured rounds (2026-11-12) and today.
// Read only: eth_estimateGas / eth_call against the bench contract of 2026-09-29, which still has freezeOwners().
// Needs a node with old state. Run from blockchain/:
//   NODE_OPTIONS=--network-family-autoselection-attempt-timeout=10000 node <this file> [rpc]
const { ethers } = require(require.resolve('ethers', { paths: [process.cwd()] }));
const RPC = process.argv[2] || 'https://sepolia.drpc.org';
const OLD_REGISTRY = '0xAfB835C93AAAe37C2Cb5a7316090ff6398081390';
const AUTHORITY = '0xc128Eb26F177BB6a3b4374A715be350887ED7726';
const ROUND = { hash: '0x4b919c6c8bd8b753238f7644b8608c3ddf50c4962c46c295be0223786f4cd997', block: 12119286, gas: 108449483 };
const PER_DAY = 3944, BATCH = 200; // 2,994 transfers + 950 revocations; batches as in the bench of 2026-09-29
const registry = new ethers.Interface([
  'function freezeOwners(uint256[] propertyIds, uint256[] ownerCommitments)',
  'function frozenOwnersOf(uint256[] propertyIds) view returns (uint256[])',
  'function publishRootWithRevocations(bytes32,uint256[],uint8[],bytes32[])',
]);
const FIELD = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
const commitment = (id) => BigInt(ethers.id(`open-procedure-${id}`)) % FIELD;
// geth's binary search stops above the real use: gasUsed * (1 + 1/126) + 1,168 (E1-figures/recompute-output.txt:94).
const used = (estimate) => (estimate - 1168) / (1 + 1 / 126);
const f = (x) => Math.round(x).toLocaleString('en');

(async () => {
  const p = new ethers.JsonRpcProvider(RPC, 11155111, { staticNetwork: true, batchMaxCount: 1 });
  const est = async (from, to, data, tag) => Number(BigInt(await p.send('eth_estimateGas', [{ from, to, data }, tag])));
  const head = await p.getBlockNumber();
  console.log(`rpc ${RPC}\nread at ${new Date().toISOString()}, head ${head}`);

  const ids = Array.from({ length: 200 }, (_, i) => BigInt(1000003 + i * 1601));
  const [entries] = registry.decodeFunctionResult('frozenOwnersOf', await p.call({ to: OLD_REGISTRY, data: registry.encodeFunctionData('frozenOwnersOf', [ids]) }));
  if (entries.some((x) => x !== 0n)) throw new Error('a sample plot already has an entry');

  const tx = await p.getTransaction(ROUND.hash);
  const [root, rIds, codes, details] = registry.decodeFunctionData('publishRootWithRevocations', tx.data);
  for (const [name, block] of [['block before the measured round', ROUND.block - 1], ['today', head]]) {
    const tag = ethers.toQuantity(block);
    console.log(`\n== ${name}: ${block}, ${new Date((await p.getBlock(block)).timestamp * 1000).toISOString()}`);
    const g = {};
    for (const n of [1, 50, 100, PER_DAY % BATCH, BATCH]) {
      const raw = await est(AUTHORITY, OLD_REGISTRY, registry.encodeFunctionData('freezeOwners', [ids.slice(0, n), ids.slice(0, n).map(commitment)]), tag);
      g[n] = used(raw);
      console.log(`open procedures n=${String(n).padStart(3)}  estimate ${f(raw)}  corrected ${f(g[n])}  per plot ${f(g[n] / n)}`);
    }
    const day = Math.floor(PER_DAY / BATCH) * g[BATCH] + g[PER_DAY % BATCH];
    console.log(`one working day, 19 x 200 + 1 x 144: ${f(day)}  = ${(day / ROUND.gas).toFixed(2)} x the measured round`);
    console.log(`one working day, one transaction each: ${f(PER_DAY * g[1])}  = ${(PER_DAY * g[1] / ROUND.gas).toFixed(2)} x the measured round`);
    // Control: per-revocation gas of the real round. Public nodes estimate at most 50 million gas, hence 100 and 300 plots.
    // Empty storage words in both cases: the plots of the round before it, and plots above every revoked one today.
    const x = block < ROUND.block ? [...rIds] : rIds.map((_, i) => BigInt(15000000 + i * 256 + 77));
    const c = async (n) => used(await est(tx.from, tx.to, registry.encodeFunctionData('publishRootWithRevocations', [root, x.slice(0, n), [...codes].slice(0, n), [...details].slice(0, n)]), tag));
    const per = (await c(300) - await c(100)) / 200;
    console.log(`control, one revocation: ${f(per)} against 113,991 in the real rounds, ratio ${(per / 113991).toFixed(4)}`);
  }
})().catch((e) => { console.error((e.shortMessage || e.message).slice(0, 400)); process.exit(1); });
