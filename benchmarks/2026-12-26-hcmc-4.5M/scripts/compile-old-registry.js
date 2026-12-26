// Compiles an old RootRegistry.sol with the project's own settings (solc 0.8.36, cancun, 200 runs): node compile-old-registry.js <source.sol> <artifact.json> <solc.exe>
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [src, dst, solc] = process.argv.slice(2);
const nm = path.resolve(__dirname, '../../../blockchain/node_modules'), sources = {};
const add = (name, text) => { if (sources[name]) return; sources[name] = { content: text };
  for (const m of text.matchAll(/import[^;]*?["']([^"']+)["'];/g)) { const n = m[1].startsWith('.') ? path.posix.join(path.posix.dirname(name), m[1]) : m[1]; add(n, fs.readFileSync(path.join(nm, n), 'utf8')); } };
add('RootRegistry.sol', fs.readFileSync(src, 'utf8'));
const input = { language: 'Solidity', sources, settings: { evmVersion: 'cancun', optimizer: { enabled: true, runs: 200 }, outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } } };
const out = JSON.parse(execFileSync(solc, ['--standard-json'], { input: JSON.stringify(input), maxBuffer: 1 << 28 }));
const bad = (out.errors ?? []).filter((e) => e.severity === 'error'); if (bad.length) throw new Error(bad[0].formattedMessage);
const c = out.contracts['RootRegistry.sol'].RootRegistry;
fs.writeFileSync(dst, JSON.stringify({ abi: c.abi, bytecode: '0x' + c.evm.bytecode.object }));
console.log(path.basename(dst), c.evm.bytecode.object.length / 2, 'bytes:', c.abi.filter((x) => x.type === 'function').map((x) => x.name).join(' '));
