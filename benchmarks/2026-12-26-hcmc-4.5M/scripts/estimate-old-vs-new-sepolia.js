// Gas of a revocation on Sepolia today, old design against new, by eth_estimateGas on the live contracts (no transaction, no key).
//   cd blockchain && node ../benchmarks/<run>/scripts/estimate-old-vs-new-sepolia.js
const fs = require('fs'), path = require('path');
const req = require('module').createRequire(path.join(process.cwd(), 'package.json'));
const { ethers } = req('ethers');
const url = req('dotenv').parse(fs.readFileSync('../.env')).SEPOLIA_RPC_URL;
const p = new ethers.JsonRpcProvider(url, 11155111, { staticNetwork: true, batchMaxCount: 1 });
const from = '0xc128Eb26F177BB6a3b4374A715be350887ED7726'; // state authority of both registries
const abi = ['function publishRootWithRevocations(bytes32,uint256[],uint8[],bytes32[])', 'function publishRoot(bytes32)'];
const contracts = { 'struct (18/10)': '0x21DfcbcAEf3ec58D5d774498941c272A351DC9eE', 'bitmap (D91, 20/12)': '0x0129d59266Ee76d66a028725e2deC0D62e5Ab6bA' };
const root = ethers.toBeHex(BigInt(ethers.id('estimate')) >> 3n, 32), i = new ethers.Interface(abi);
// Ids spread like the city workload (153 k + 1), above any id used so far on these contracts.
const ids = (n) => Array.from({ length: n }, (_, k) => 9_000_001 + 459 * k);
const est = (to, n) => p.estimateGas({ from, to, data: n ? i.encodeFunctionData('publishRootWithRevocations', [root, ids(n), ids(n).map(() => 2), ids(n).map((x) => ethers.id('d' + x))]) : i.encodeFunctionData('publishRoot', [root]) });
(async () => {
  const out = { block: await p.getBlockNumber(), at: new Date().toISOString(), rows: [] };
  for (const [name, to] of Object.entries(contracts)) for (const n of [0, 1, 50, 150]) {
    try { out.rows.push({ design: name, revocations: n, gas: Number(await est(to, n)) }); } catch (e) { out.rows.push({ design: name, revocations: n, error: String(e.shortMessage ?? e.message).replace(url, '<RPC>').slice(0, 160) }); }
  }
  for (const name of Object.keys(contracts)) { const r = (n) => out.rows.find((x) => x.design === name && x.revocations === n)?.gas; out[name] = { perRevocation: Math.round((r(150) - r(50)) / 100) }; }
  fs.writeFileSync(path.join(__dirname, '../data/gas-replay/sepolia-estimates.json'), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1)); process.exit(0);
})();
