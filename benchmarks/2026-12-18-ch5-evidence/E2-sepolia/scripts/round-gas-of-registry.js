// Gas of every round of a registry, from the table written by read-registry-as-outsider.js --json. Read-only.
// Splits the gas with EIP-8037: new slots = rootHistory[v] (+3 in the first round) + bitmap words never used before.
const fs = require('fs');
const { ethers, abi, retry } = require('./lib');
const SLOT = 64 * 1530;
(async () => {
  const p = new ethers.JsonRpcProvider(process.env.RPC_URL, undefined, { batchMaxCount: 1 });
  const iface = new ethers.Interface(abi('RootRegistry')), used = new Set(), n = (x) => Number(BigInt(x));
  console.log('| version | function | revocations | new bitmap words | tx gas limit | gas used | state gas (derived) | execution gas (derived) |\n|---|---|---|---|---|---|---|---|');
  for (const r of JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).table) {
    const [tx, rc] = [await retry(() => p.send('eth_getTransactionByHash', [r.tx])), await retry(() => p.send('eth_getTransactionReceipt', [r.tx]))];
    const call = iface.parseTransaction({ data: tx.input }), words = new Set([...(call.args.propertyIds ?? [])].map((i) => String(i >> 8n)).filter((w) => !used.has(w)));
    words.forEach((w) => used.add(w));
    const state = ((r.version === 1 ? 4 : 1) + words.size) * SLOT;
    console.log(`| ${r.version} | ${call.name} | ${r.revocations} | ${words.size} | ${n(tx.gas)} | ${n(rc.gasUsed)} | ${state} | ${n(rc.gasUsed) - state} |`);
  }
  process.exit(0);
})().catch((e) => { console.error(String(e.message).replaceAll(process.env.RPC_URL, '<SEPOLIA_RPC_URL>').slice(0, 300)); process.exit(1); });
