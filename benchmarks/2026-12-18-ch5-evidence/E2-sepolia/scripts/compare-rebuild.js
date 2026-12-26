// EC2: the root rebuilt from the rows (raw/rebuild.txt) against latestRoot read from the bench contract on Sepolia now.
const fs = require('fs');
const path = require('path');
const { ethers, abi, retry } = require('./lib');
const raw = (f) => path.join(__dirname, '../raw', f);
(async () => {
  const text = fs.readFileSync(raw('rebuild.txt'), 'utf8');
  const field = (n) => text.match(new RegExp(`^ *${n} +: *([\\d,]+)`, 'm'))[1].replaceAll(',', '');
  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL, undefined, { batchMaxCount: 1 });
  const registry = new ethers.Contract('0xC7848D47591055d4FE93468b0e2Fb0590F8C91aa', abi('RootRegistry'), provider);
  const blockTag = await retry(() => provider.getBlockNumber());
  const [root, version] = [await retry(() => registry.latestRoot({ blockTag })), await retry(() => registry.rootVersion({ blockTag }))];
  const rebuilt = field('root');
  console.log(`read at            : ${new Date().toISOString()}, Sepolia block ${blockTag}\nleaves             : ${field('leaves')}\nnodes              : ${field('nodes')}\nrebuilt from rows  : ${rebuilt}\nlatestRoot (chain) : ${BigInt(root)}\nrootVersion (chain): ${version}\n${BigInt(root) === BigInt(rebuilt) ? 'MATCH' : 'MISMATCH'}`);
  process.exit(BigInt(root) === BigInt(rebuilt) ? 0 : 1);
})().catch((e) => { console.error(String(e.message).replaceAll(process.env.RPC_URL, '<SEPOLIA_RPC_URL>').slice(0, 300)); process.exit(1); });
