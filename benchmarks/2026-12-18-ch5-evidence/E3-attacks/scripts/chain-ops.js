// Direct calls on the local RootRegistry with Hardhat's public test accounts (0 = admin + authority).
//   node chain-ops.js publish <account#> <rootDecimal> | publish-revoking <account#> <root> <id> | register <account#> |
//                     role <AUTHORITY|ATTESTER> <grant|revoke> <address|account#> | events | isRevoked <id...>
const path = require('path');
const BC = path.resolve(__dirname, '../../../../blockchain');
const req = require('module').createRequire(path.join(BC, 'package.json'));
const { ethers } = req('ethers');
const d = require(path.join(BC, 'deployments/localhost.json'));
const abi = require(path.join(BC, 'artifacts/contracts/RootRegistry.sol/RootRegistry.json')).abi;
const provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545');
const b32 = (x) => ethers.zeroPadValue(ethers.toBeHex(BigInt(x)), 32);
(async () => {
  const [cmd, a, b, c] = process.argv.slice(2);
  const signer = async (n) => provider.getSigner(Number(n));
  const reg = (s) => new ethers.Contract(d.contracts.RootRegistry, abi, s);
  const name = (e) => { const data = e.data ?? e.info?.error?.data?.data ?? e.info?.error?.data; const p = data && typeof data === 'string' ? reg(provider).interface.parseError(data) : null; return p ? `${p.name}(${p.args.map(String).join(', ')})` : e.shortMessage ?? String(e); };
  const send = async (p) => { try { const r = await (await p()).wait(); return `mined, block ${r.blockNumber}`; } catch (e) { return 'REVERT ' + name(e); } };
  const s0 = await signer(0);
  if (cmd === 'publish') { const s = await signer(a); console.log(`publishRoot by account #${a} ${await s.getAddress()}:`, await send(() => reg(s).publishRoot(b32(b)))); }
  else if (cmd === 'publish-revoking') { const s = await signer(a); console.log(`publishRootWithRevocations(${c}) by account #${a}:`, await send(() => reg(s).publishRootWithRevocations(b32(b), [c], [1], [ethers.id('x')]))); }
  else if (cmd === 'register') { const s = await signer(a); console.log(`registerAuthority(${await s.getAddress()}, same institute hash) by the admin:`, await send(async () => reg(s0).registerAuthority(await s.getAddress(), d.authority.instituteHash))); }
  else if (cmd === 'role') { const role = ethers.id(a === 'AUTHORITY' ? 'STATE_AUTHORITY_ROLE' : 'ATTESTER_ROLE'); const who = c.startsWith('0x') ? c : await (await signer(c)).getAddress(); console.log(`${b}Role(${a}) ${who} by the admin:`, await send(() => reg(s0)[b === 'grant' ? 'grantRole' : 'revokeRole'](role, who))); }
  else if (cmd === 'isRevoked') for (const id of process.argv.slice(3)) console.log(`isRevoked(${id}) =`, await reg(provider).isRevoked(id));
  else if (cmd === 'events') for (const l of await provider.getLogs({ address: d.contracts.RootRegistry, fromBlock: 0 })) { const e = reg(provider).interface.parseLog(l); console.log(`block ${l.blockNumber} ${e.name} ${JSON.stringify(Object.fromEntries(e.fragment.inputs.map((i, k) => [i.name, String(e.args[k])])))}`); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
