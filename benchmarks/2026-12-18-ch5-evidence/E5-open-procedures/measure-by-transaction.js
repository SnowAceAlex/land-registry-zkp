// Optional check of estimate-open-procedures.js with two real transactions on Sepolia (200 and 144 plots).
// The wallet must be the authority of the bench contract of 2026-09-29, 0xc128…7726. Without SEND=1 nothing is sent.
//   cd blockchain && SEND=1 node --env-file=../.env ../benchmarks/2026-12-18-ch5-evidence/E5-open-procedures/measure-by-transaction.js
const { ethers } = require(require.resolve('ethers', { paths: [process.cwd()] }));
const REGISTRY = '0xAfB835C93AAAe37C2Cb5a7316090ff6398081390';
const AUTHORITY = '0xc128Eb26F177BB6a3b4374A715be350887ED7726';
const FIRST_ID = Number(process.env.FIRST_ID || 2000003); // a second run needs another start, e.g. FIRST_ID=3000003
const abi = new ethers.Interface(['function freezeOwners(uint256[],uint256[])', 'function frozenOwnersOf(uint256[]) view returns (uint256[])']);
(async () => {
  const p = new ethers.JsonRpcProvider(process.env.RPC || 'https://sepolia.drpc.org', 11155111, { staticNetwork: true, batchMaxCount: 1 });
  const used = {};
  for (const [k, n] of [200, 144].entries()) {
    const ids = Array.from({ length: n }, (_, i) => BigInt(FIRST_ID + (k * 200 + i) * 1601));
    const [old] = abi.decodeFunctionResult('frozenOwnersOf', await p.call({ to: REGISTRY, data: abi.encodeFunctionData('frozenOwnersOf', [ids]) }));
    if (old.some((x) => x !== 0n)) throw new Error('some plots already have an entry: choose another FIRST_ID');
    const data = abi.encodeFunctionData('freezeOwners', [ids, ids.map((id) => BigInt(ethers.id(`open-procedure-${id}`)) >> 3n)]);
    const gasLimit = await p.estimateGas({ from: AUTHORITY, to: REGISTRY, data });
    if (process.env.SEND !== '1') { console.log(`${n} plots: estimate ${gasLimit} (nothing sent)`); continue; }
    const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, p);
    if (wallet.address !== AUTHORITY) throw new Error(`PRIVATE_KEY belongs to ${wallet.address}, not to the authority`);
    const r = await (await wallet.sendTransaction({ to: REGISTRY, data, gasLimit })).wait();
    used[n] = Number(r.gasUsed);
    console.log(`${n} plots: gasUsed ${r.gasUsed}, block ${r.blockNumber}, tx ${r.hash}`);
  }
  if (used[144]) console.log(`one working day of 3,944 procedures: ${(19 * used[200] + used[144]).toLocaleString('en')} gas`);
})().catch((e) => { console.error((e.shortMessage || e.message).slice(0, 300)); process.exit(1); });
