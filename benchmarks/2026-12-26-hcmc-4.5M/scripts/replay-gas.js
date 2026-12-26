// The month of the city workload, gas only: same plots, same days, one registry contract per design, on Hardhat's gas rules.
//   cd blockchain && DESIGN=bitmap|old-struct|old-freeze FROM=1 TO=22 CAP=591 npx hardhat run --no-compile ../benchmarks/<run>/scripts/replay-gas.js
const fs = require('fs'), path = require('path');
const req = require('module').createRequire(path.join(process.cwd(), 'package.json'));
const { ethers } = req('hardhat');
const DESIGN = process.env.DESIGN, FROM = Number(process.env.FROM ?? 1), TO = Number(process.env.TO ?? 22), CAP = Number(process.env.CAP);
const N = 4_500_000, TRANSFERS = 65_868, REVOCATIONS = 20_890, DAYS = 22, need = TRANSFERS + REVOCATIONS;
const OUT = path.join(__dirname, '../data/gas-replay');
// Same selection as web-app/backend/scripts/bench-replay-month.ts over a register seeded with ids 3i + 1.
const step = Math.floor(N / need), id = (k) => 3 * step * k + 1, isRev = (i) => Math.floor(((i + 1) * REVOCATIONS) / need) > Math.floor((i * REVOCATIONS) / need);
const all = Array.from({ length: need }, (_, k) => k), rev = all.filter(isRev).map(id), tr = all.filter((k) => !isRev(k)).map(id);
const root = (s) => ethers.toBeHex(BigInt(ethers.id(s)) >> 3n, 32);
(async () => {
  const [me] = await ethers.getSigners();
  const art = DESIGN === 'bitmap' ? req('./artifacts/contracts/RootRegistry.sol/RootRegistry.json') : JSON.parse(fs.readFileSync(path.join(OUT, `${DESIGN}.artifact.json`)));
  const reg = await new ethers.ContractFactory(art.abi, art.bytecode, me).deploy(me.address);
  await (await reg.registerAuthority(me.address, ethers.id('bench'))).wait();
  const gasOf = async (tx) => (await (await tx).wait()).gasUsed;
  const first = await gasOf(reg.publishRoot(root('genesis')));
  const days = [];
  for (let d = FROM; d <= TO; d++) {
    const ids = rev.filter((_, i) => i % DAYS === d - 1), detail = ethers.id(`bench replay, day ${d}`), rounds = []; let freeze = 0n, freezeTxs = 0;
    if (DESIGN === 'old-freeze') { const open = [...tr.filter((_, i) => i % DAYS === d - 1), ...ids]; for (let i = 0; i < open.length; i += 200) { const b = open.slice(i, i + 200); freeze += await gasOf(reg.freezeOwners(b, b.map((x) => root(`owner ${x}`)))); freezeTxs++; } }
    for (let i = 0; i < ids.length; i += CAP) { const b = ids.slice(i, i + CAP); rounds.push(await gasOf(reg.publishRootWithRevocations(root(`${d}/${i}`), b, b.map(() => 2), b.map(() => detail)))); }
    days.push({ day: d, revocations: ids.length, rounds: rounds.length, gas: rounds.reduce((a, b) => a + b, 0n).toString(), roundGas: rounds.map(String), ...(freezeTxs ? { freezeTxs, freezeGas: freeze.toString() } : {}) });
  }
  const sum = (k) => days.reduce((a, x) => a + BigInt(x[k] ?? 0), 0n);
  const res = { design: DESIGN, cap: CAP, days: `${FROM}-${TO}`, firstRootGas: first.toString(), revocations: days.reduce((a, x) => a + x.revocations, 0), rounds: days.reduce((a, x) => a + x.rounds, 0), gas: sum('gas').toString(), freezeGas: sum('freezeGas').toString(), perDay: days };
  fs.writeFileSync(path.join(OUT, `${DESIGN}-${FROM}-${TO}.json`), JSON.stringify(res, null, 1));
  const { perDay, ...head } = res; console.log(JSON.stringify(head), JSON.stringify(perDay[0]));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
