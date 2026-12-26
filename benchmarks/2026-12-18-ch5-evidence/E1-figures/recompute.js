// E1 (18/12/2026): recompute every Chapter 5 number from the raw bench files. Read-only.
// Run: node recompute.js > recompute-output.txt
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const REPO = path.resolve(__dirname, '../../..');
const D = path.join(REPO, 'benchmarks/2026-11-12-hcmc-4.5M-final/data');
const RES = path.join(REPO, 'blockchain/bench/results');
const json = (p) => JSON.parse(fs.readFileSync(path.isAbsolute(p) ? p : path.join(D, p), 'utf8'));
const text = (p) => fs.readFileSync(path.join(D, p), 'utf8');

const sum = (a) => a.reduce((x, y) => x + y, 0);
const mean = (a) => sum(a) / a.length;
const sorted = (a) => [...a].sort((x, y) => x - y);
const median = (a) => {
  const s = sorted(a), n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
};
const nearest = (a, q) => sorted(a)[Math.max(0, Math.ceil(q * a.length) - 1)]; // same rule as bench/lib/stats.ts
assert.strictEqual(median([3, 1, 2]), 2);
assert.strictEqual(median([4, 1, 2, 3]), 2.5);
assert.strictEqual(nearest([1, 2, 3, 4], 0.5), 2);
const n0 = (x) => Math.round(x).toLocaleString('en-US');
const f1 = (x) => x.toFixed(1);
const h = (t) => console.log(`\n## ${t}`);
const STAGES = ['queueMs', 'draftMs', 'signMs', 'confirmMs'];

function monthStats(label, perDay) {
  console.log(`\n${label}`);
  const rows = perDay.map((d) => ({ ...d, total: sum(STAGES.map((s) => d[s])) }));
  for (const r of rows)
    console.log(
      `  day ${String(r.day).padStart(2)}  T ${r.transfers} R ${r.revocations} I ${r.issuances} rounds ${r.rounds}` +
        `  queue ${f1(r.queueMs / 1e3)}  draft ${f1(r.draftMs / 1e3)}  sign ${f1(r.signMs / 1e3)}  confirm ${f1(r.confirmMs / 1e3)}  total ${f1(r.total / 1e3)} s  gas ${n0(+r.gasUsed)}`,
    );
  const table = (name, set) => {
    console.log(`  -- ${name} (${set.length} days), seconds`);
    for (const s of [...STAGES, 'total']) {
      const v = set.map((r) => r[s] / 1e3);
      console.log(
        `     ${s.padEnd(10)} median ${f1(median(v))}  p50(nearest-rank) ${f1(nearest(v, 0.5))}  mean ${f1(mean(v))}  min ${f1(Math.min(...v))}  max ${f1(Math.max(...v))}`,
      );
    }
  };
  table('all days', rows);
  if (rows.length > 1) table('days 2..end', rows.slice(1));
  const t2 = rows.slice(1).map((r) => r.confirmMs / r.total);
  if (t2.length) console.log(`  confirm share of the day, days 2..end: median ${(median(t2) * 100).toFixed(1)}%`);
  console.log(`  sum of gas ${n0(sum(rows.map((r) => +r.gasUsed)))}  rounds ${sum(rows.map((r) => r.rounds))}`);
  return rows;
}

h('Month replays');
const hh = json('phase3-hardhat/month.json'), sp = json('phase3-sepolia/month.json');
const hhRows = monthStats('LOCAL (Hardhat), 22 days', hh.perDay);
const spRows = monthStats('SEPOLIA, 5 days', sp.perDay);
assert.strictEqual(sum(hhRows.map((r) => +r.gasUsed)), 545406014);
assert.strictEqual(sum(spRows.map((r) => +r.gasUsed)), 542293051);
console.log('local days with 949 revocations:', hhRows.filter((r) => r.revocations === 949).map((r) => r.day).join(','));
console.log('local days with 949 issuances  :', hhRows.filter((r) => r.issuances === 949).map((r) => r.day).join(','));
console.log('sepolia revocations per day    :', spRows.map((r) => r.revocations).join(','));
for (const [l, m, rows] of [['local', hh, hhRows], ['sepolia', sp, spRows]]) {
  assert.strictEqual(sum(rows.map((r) => r.transfers)), m.transfers);
  console.log(`${l} totals: transfers ${m.transfers} revocations ${m.revocations} issuances ${sum(rows.map((r) => r.issuances))}`);
}

h('Round gas (on-chain receipts)');
const rgH = json('phase3-hardhat/round-gas.json'), rgAll = json('phase3-sepolia/round-gas.json');
const genesis = rgAll.find((r) => r.gasUsed === 461531), rgS = rgAll.filter((r) => r !== genesis);
assert.strictEqual(sum(rgH.map((r) => r.gasUsed)), 545406014);
assert.strictEqual(sum(rgS.map((r) => r.gasUsed)), 542293051);
console.log(`local rounds ${rgH.length}, sum ${n0(sum(rgH.map((r) => r.gasUsed)))}`);
for (const n of [...new Set(rgH.map((r) => r.logs - 1))].sort((a, b) => b - a)) {
  const g = rgH.filter((r) => r.logs - 1 === n).map((r) => r.gasUsed);
  console.log(`  ${n} revocations: ${g.length} rounds, min ${n0(Math.min(...g))} median ${n0(median(g))} max ${n0(Math.max(...g))}`);
}
const a591 = median(rgH.filter((r) => r.logs === 592).map((r) => r.gasUsed));
const a359 = median(rgH.filter((r) => r.logs === 360).map((r) => r.gasUsed));
const slopeH = (a591 - a359) / (591 - 359);
console.log(`  local slope ${slopeH.toFixed(1)} gas/revocation, intercept ${n0(a591 - 591 * slopeH)}`);
for (const r of rgS)
  console.log(
    `  sepolia day ${r.day} block ${r.block} gas ${n0(r.gasUsed)} logs ${r.logs} (=> ${r.logs - 1} PropertyRevoked) ` +
      `${((r.gasUsed / r.blockGasLimit) * 100).toFixed(1)}% of block limit ${n0(r.blockGasLimit)}; price ${(+r.effectiveGasPriceWei / 1e9).toFixed(6)} gwei; fee ${r.feeEth.toFixed(6)} ETH`,
  );
console.log(`  sepolia sum ${n0(sum(rgS.map((r) => r.gasUsed)))}; fees ${sum(rgS.map((r) => r.feeEth)).toFixed(6)} ETH; mean gas/day ${n0(mean(rgS.map((r) => r.gasUsed)))}`);
console.log(`  sepolia genesis round: ${n0(genesis.gasUsed)} gas, fee ${genesis.feeEth} ETH; all six fees ${sum(rgAll.map((r) => r.feeEth)).toFixed(6)} ETH`);
const perDayEth1 = (mean(rgS.map((r) => r.gasUsed)) * 1) / 1e9;
console.log(`  one day at 1 gwei: ${perDayEth1.toFixed(4)} ETH`);

h('Revocation storage words: did every benched revocation open a new 256-bit word?');
// id = 3i+1 for genesis row i (bench:seed, scattered layout); selection rule copied from bench-replay-month.ts:256-281
for (const [l, T, R, days] of [['local', 65868, 20890, 22], ['sepolia', 14970, 4750, 5]]) {
  const needed = T + R, step = Math.floor(4500000 / needed);
  const isRev = (i) => Math.floor(((i + 1) * R) / needed) > Math.floor((i * R) / needed);
  const ids = [];
  for (let i = 0; i < needed; i++) if (isRev(i)) ids.push(3 * i * step + 1);
  const words = new Set(ids.map((x) => Math.floor(x / 256)));
  assert.strictEqual(ids.length, R);
  console.log(`  ${l}: step ${step}, ${ids.length} revoked ids in ${words.size} distinct words (${days} days)`);
}

h('Marginal gas of one revocation');
const struct = json(path.join(RES, '2026-10-06-d82-pipeline/revocation-gas-post-glamsterdam.json'));
const base0 = struct.ladder.find((x) => x.n === 0).gas;
console.log(`  Sepolia, bitmap, new word, from mined rounds: (108,460,895 - ${n0(base0)}) / 950 = ${((108460895 - base0) / 950).toFixed(1)} (base: estimateGas, 06/10)`);
console.log(`  Sepolia, bitmap, new word, 989 items mined 26/10 (text only): (113,197,292 - 461,531) / 989 = ${((113197292 - 461531) / 989).toFixed(1)}`);
const ladder = struct.ladder.filter((x) => x.n > 0);
const last = ladder[ladder.length - 1];
const xs = struct.ladder.map((p) => p.n), ys = struct.ladder.map((p) => p.gas);
const mx = mean(xs), my = mean(ys);
const slope = sum(xs.map((x, i) => (x - mx) * (ys[i] - my))) / sum(xs.map((x) => (x - mx) ** 2));
console.log(`  Sepolia, struct (rejected), estimateGas 06/10: least-squares slope ${slope.toFixed(1)}; (n=125 - n=0)/125 = ${((last.gas - base0) / 125).toFixed(1)}; gasAtMax(136) off line by ${n0(struct.gasAtMax - (base0 + 136 * slope))}`);
const old = fs.readdirSync(RES).find((x) => x.startsWith('2026-10-06T10-56-29'));
const om = json(path.join(RES, old, 'month.json'));
const og = om.perDay.map((d) => +d.gasUsed);
console.log(`  Local, struct, pre-fork 06/10: ${om.perDay[0].revocations} published per day, gas/day ${n0(Math.min(...og))}..${n0(Math.max(...og))}, total ${n0(+om.totalGas)}`);
console.log(`    per revocation with first-publish base 115,629: ${((13945958 - 115629) / 150).toFixed(1)}; with later-round base 64,339: ${((13945958 - 64339) / 150).toFixed(1)}`);

h('eth_estimateGas on Sepolia overshoots gasUsed by 1/126 + 1,168 (geth binary search), so estimateGas figures are upper values');
// Rule read off the six mined rounds: gas limit sent = estimate (sign:root lets ethers estimate), gasUsed from the receipt.
const geth = (G) => Math.floor((((G + 2300) * 64) / 63 + G - 1) / 2);
const real = (est) => ((est - 1167.75) * 126) / 127;
const e2 = json(path.join(__dirname, '../E2-sepolia/raw/round-txs.json')).rounds;
for (const r of e2) {
  assert.strictEqual(geth(r.gasUsed), r.txGasLimit);
  console.log(`  day ${r.day}: gasUsed ${n0(r.gasUsed)}  gas limit sent ${n0(r.txGasLimit)}  predicted ${n0(geth(r.gasUsed))}`);
}
const base0r = real(base0), structR = (slope * 126) / 127, bitmapR = (108460895 - base0r) / 950;
console.log(`  publish with 0 revocations, corrected: ${n0(base0r)}; publishRoot later round, corrected: ${n0(real(struct.publishRootOnly))} (estimate ${n0(struct.publishRootOnly)})`);
console.log(`  bitmap, new word: ${bitmapR.toFixed(1)} real -> predicted estimate ${((bitmapR * 127) / 126).toFixed(1)} (revocation-ceiling-sepolia.txt says 114,896)`);
console.log(`  bitmap, existing word: (16,060,652 - ${n0(base0r)}) / 989 = ${((16060652 - base0r) / 989).toFixed(1)} real (text only); documented estimate 16,230`);
console.log(`  struct: ${structR.toFixed(1)} real against ${slope.toFixed(1)} estimated (${((slope / structR - 1) * 100).toFixed(2)}% too high)`);
const S = 97920, cap = 2 ** 24;
for (const [l, per, slots, want] of [['bitmap new word', bitmapR, 1, 1039], ['struct', structR, 4, 316]]) {
  const exec = per - slots * S, n = (cap - (base0r - S)) / exec;
  assert.strictEqual(Math.floor(n), want);
  console.log(`  ceiling ${l}: execution part ${exec.toFixed(1)} per item -> (2^24 - ${n0(base0r - S)}) / it = ${n.toFixed(2)} -> ${Math.floor(n)} (measured ${want})`);
}
console.log(`  total gas at the ceilings: bitmap ${n0(base0r + 1039 * bitmapR)}, struct ${n0(base0r + 316 * structR)}`);

h('Transaction ceiling vs block limit');
console.log(`  2^24 = ${n0(2 ** 24)}`);
console.log(`  local worst case at 641 items: ${n0(66227 + 641 * 25960)} gas vs 2^24`);
console.log(`  local round of 591 = ${((a591 / 2 ** 24) * 100).toFixed(1)}% of 2^24`);

h('Rejected design: on-chain register of open procedures (freeze, D79)');
const fz = json(path.join(RES, '2026-09-29T10-28-23-951Z/month.json'));
console.log(`  month: freeze ${n0(+fz.totalFreezeGas)}, publish ${n0(+fz.totalGas)}, sum ${n0(+fz.totalFreezeGas + +fz.totalGas)}; freeze/day ${n0(+fz.totalFreezeGas / fz.perDay.length)} over ${fz.perDay.length} days`);
console.log(`  saving of the status attestation: ${((+fz.totalFreezeGas / (+fz.totalFreezeGas + +fz.totalGas)) * 100).toFixed(1)}%`);
console.log(`  one freeze per transaction: 3,944 x 49,501 = ${n0(3944 * 49501)} gas/day in 3,944 transactions (derived)`);
console.log(`  batches of 200: ceil(3,944/200) = ${Math.ceil(3944 / 200)} transactions/day`);
console.log(`  revocations published that month: ${sum(fz.perDay.map((d) => d.revocations ?? 0))} (perDay field)`);

h('Money on mainnet (derived)');
const fh = json('phase2/feehistory-mainnet.json').result;
const p = (a, q) => sorted(a)[Math.floor(q * (a.length - 1))]; // rule of scripts/run-network.sh:31
const bf = fh.baseFeePerGas.map((x) => Number(BigInt(x)) / 1e9), tip = fh.reward.map((r) => Number(BigInt(r[1])) / 1e9);
const price = p(bf, 0.5) + p(tip, 0.5);
const usd = json('phase2/eth-usd.json').data.amount * 1, vnd = json('phase2/usd-rates.json').VND * 1;
console.log(`  base fee p50 ${p(bf, 0.5).toFixed(6)} gwei, tip p50 ${p(tip, 0.5).toFixed(6)} gwei, sum ${price.toFixed(6)} gwei; blocks ${bf.length}`);
for (const [l, g] of [['month, current mainnet rules (measured locally)', 545406014], ['month, Sepolia rules = 22 x mean day', 22 * mean(rgS.map((r) => r.gasUsed))]]) {
  const eth = (g * price) / 1e9;
  console.log(`  ${l}: ${n0(g)} gas -> ${eth.toFixed(5)} ETH -> ${(eth * usd).toFixed(2)} USD (at ${usd}) -> ${n0(eth * usd * vnd)} VND; per day ${(eth / 22).toFixed(6)} ETH`);
}

h('Load');
for (const net of ['hardhat', 'sepolia']) {
  const dir = path.join(D, `phase3-${net}/results`);
  for (const run of fs.readdirSync(dir)) for (const f of fs.readdirSync(path.join(dir, run)).filter((x) => x.startsWith('proof-load')&&x.endsWith('.json'))) {
    const j = json(path.join(dir, run, f));
    console.log(`  ${net.padEnd(8)} ${String(j.mode ?? j.route).padEnd(22)} c=${String(j.concurrency).padStart(2)} ${f1(j.requestsPerSecond)} req/s p50 ${j.latencyMs.p50} p95 ${j.latencyMs.p95} p99 ${j.latencyMs.p99} max ${j.latencyMs.max} ${JSON.stringify(j.statuses)}`);
  }
}

h('Backend memory (RSS, KB samples -> MB = KB/1024)');
const rss = (file, from, to, label) => {
  const r = text(file).trim().split(/\r?\n/).map((l) => l.split(',').map(Number)).filter(([t]) => t >= from && t <= to);
  const kb = r.map((x) => x[1]), peak = Math.max(...kb), at = r.find((x) => x[1] === peak)[0];
  console.log(
    `  ${label}: ${r.length} samples over ${r[r.length - 1][0] - r[0][0]} s; mean ${n0(mean(kb) / 1024)} MB; peak ${n0(peak / 1024)} MB at ${new Date(at * 1e3).toISOString()}; ` +
      `>2 GiB ${((kb.filter((x) => x > 2097152).length / kb.length) * 100).toFixed(1)}%; >3 GiB ${kb.filter((x) => x > 3145728).length} samples`,
  );
};
const endOf = (f) => Date.parse(json(f).at) / 1e3;
rss('phase3-hardhat/backend-rss.csv', 0, Infinity, 'local, whole file');
rss('phase3-hardhat/backend-rss.csv', 0, endOf('phase3-hardhat/month.json'), 'local, month only');
rss('phase3-sepolia/backend-rss.csv', 0, Infinity, 'sepolia, whole file (month + load test)');
rss('phase3-sepolia/backend-rss.csv', 0, endOf('phase3-sepolia/month.json'), 'sepolia, month only');
rss('a1-branches/backend-rss.csv', 0, Infinity, 'A1, 3 days, 38 branches');

h('Confirm breakdown');
const cb = text('phase3-hardhat/confirm-breakdown.txt');
console.log(cb.split(/\r?\n/).filter((l) => /mean|proofInOverlay|buildBundle|pdfRender|zip|total|projectRoot/i.test(l)).map((l) => '  ' + l.trim()).join('\n'));
console.log(`  bundle share ${((99.72 / 107.831) * 100).toFixed(2)}%; proofInOverlay share ${((5.752 / 107.831) * 100).toFixed(2)}%; zip ${((2.359 / 107.831) * 100).toFixed(2)}%`);
console.log(`  3,944 x 107.831 ms = ${f1((3944 * 107.831) / 1e3)} s; archive 3,944 x 37,991 B = ${f1((3944 * 37991) / 1e6)} MB`);

h('Tree work per working day (EC9) - SUM, not a measurement');
const a3 = json('a3-draft-breakdown/draft-breakdown.json');
const pr = a3.full.map((r) => r.stepsMs.projectRoot), lu = a3.full.map((r) => r.stepsMs.leafUpdates);
const it = a3.full[0].items, leavesA3 = it.issuances + it.transfers + it.revocations;
const warm = mean(pr.slice(1)), msPerLeaf = warm / leavesA3, pathS = (3944 * 5.752) / 1e3;
const dayLeaves = 2994 + 950 + 950;
console.log(`  A3 items ${JSON.stringify(it)} = ${leavesA3} leaves; projectRoot ${pr.join('/')} ms (run 1 cold); leafUpdates ${lu.join('/')} ms`);
console.log(`  warm ${f1(warm)} ms = ${msPerLeaf.toFixed(3)} ms/leaf; a day changes ${dayLeaves} leaves in either configuration (local 591+359 in two rounds, Sepolia 950 in one)`);
console.log(`  projection of one day ${f1((msPerLeaf * dayLeaves) / 1e3)} s; x2 (draft + confirm) ${f1((2 * msPerLeaf * dayLeaves) / 1e3)} s; paths 3,944 x 5.752 ms = ${f1(pathS)} s`);
const s1 = (2 * msPerLeaf * dayLeaves) / 1e3 + pathS;
console.log(`  brief's way (591 only): 2 x ${f1(Math.min(...pr) / 1e3)}..${f1(Math.max(...pr) / 1e3)} + ${f1(pathS)} = ${f1((2 * Math.min(...pr)) / 1e3 + pathS)}..${f1((2 * Math.max(...pr)) / 1e3 + pathS)} s`);
console.log(`  whole day, warm: ${f1(s1)} s; first projection cold: ${f1(s1 + (pr[0] - warm) * (dayLeaves / leavesA3) / 1e3)} s; plus leafUpdates x2: ${f1(s1 + (2 * mean(lu.slice(1))) / 1e3)} s (warm), ${f1(s1 + (pr[0] - warm) * (dayLeaves / leavesA3) / 1e3 + (lu[0] + lu[1]) / 1e3)} s (first cold)`);
const ni = a3.noIssuance.map((r) => r.stepsMs.projectRoot);
console.log(`  no-issuance runs projectRoot ${ni.join('/')} ms; day without issuance: 2 x ${f1(mean(ni) / 1e3)} + 2,994 x 5.752 ms = ${f1((2 * mean(ni)) / 1e3 + (2994 * 5.752) / 1e3)} s`);
console.log(`  projectRoot share of the draft: ${a3.full.map((r) => ((r.stepsMs.projectRoot / r.totalMs) * 100).toFixed(1) + '%').join(' ')}`);

h('A1 / A3 / A4 ratios against the month run (days 1-3)');
const cmp = (label, rows) =>
  rows.forEach((r, i) => {
    const m = hhRows[i];
    console.log(`  ${label} day ${r.day}: draft ${f1(r.draftMs / 1e3)} (x${(r.draftMs / m.draftMs).toFixed(2)}), confirm ${f1(r.confirmMs / 1e3)} (${(((r.confirmMs - m.confirmMs) / m.confirmMs) * 100).toFixed(1)}%), gas ${n0(+r.gasUsed)} (month ${n0(+m.gasUsed)}; ratio ${(m.gasUsed / r.gasUsed).toFixed(2)})`);
  });
cmp('A1 38 branches', json('a1-branches/month.json').perDay);
cmp('A3 replay of day 1, one HQ archive', json('a3-draft-breakdown/month-day1.json').perDay);
cmp('A4 scattered 100k', json('a4-n-independence/scattered-100k/month.json').perDay);
cmp('A4 contiguous 100k', json('a4-n-independence/contiguous-100k/month.json').perDay);
const sc = json('a4-n-independence/scattered-100k/month.json').perDay;
console.log('  draft 4.5M / 100k scattered per day:', sc.map((r, i) => (hhRows[i].draftMs / r.draftMs).toFixed(2)).join(' '));

h('Projected root of draft #44 = root rebuilt by A2');
const log = text('phase3-hardhat/backend.log');
const root44 = /change set draft #44:.*?projected root (\d+)/.exec(log)[1];
const reb = /rebuilt from rows\s*: (\d+)/.exec(text('a2-tree-check/rebuild-compare.txt'))[1];
assert.strictEqual(root44, reb);
console.log(`  ${root44} (equal)`);
const tc = json('a2-tree-check/tree-check.json');
console.log('  tree-check.json keys:', Object.keys(tc).join(','));
console.log('  ' + JSON.stringify(tc).slice(0, 700));

h('Table A (layout of the paper): local gas = mainnet rules of 12/11, money derived at p50 base fee + tip');
const dep = fs.readFileSync(path.join(D, 'phase2/deploy-blocks.json'), 'utf8').trim().split(/\r?\n/).map((l) => JSON.parse(l).result).filter(Boolean).map((b) => Number(BigInt(b.gasUsed)));
const depS = json('phase3-sepolia/deploy-gas.json').map((t) => t.gasUsed);
assert.strictEqual(dep.length, 7);
const row = (name, gl, gs) => console.log(`  ${name.padEnd(46)} local ${n0(gl).padStart(11)}  sepolia ${gs ? n0(gs).padStart(11) : '          -'}  ${((gl * price) / 1e9).toFixed(8)} ETH  ${((gl * price * usd) / 1e9).toFixed(4)} USD`);
['RootRegistry', 'Groth16VerifierOwnership', 'Groth16VerifierMortgage', 'Groth16VerifierTransfer', 'LandRegistryVerifier', 'registerAuthority', 'grantRole'].forEach((n, i) => row(n, dep[i], depS[i]));
row('five deployments + two role calls', sum(dep), sum(depS.slice(0, 7)));
row('publishRoot, first', 115651, 461531);
row('publishRoot, later', 64339, real(struct.publishRootOnly));
row('round of 591 revocations', a591);
row('round of 950 revocations', 0, 108460895);
row('one working day (591 + 359)', +hhRows[1].gasUsed);
for (const m of json('phase1/gas-metrics.json').metrics) row(`verify ${m.circuit} (view; gas if sent)`, +m.verifyGas);
const now = 0.3722 + 0.0647; // E2-sepolia/raw/network-state.txt:14-17, mainnet p50 on 18/12
console.log(`  price sensitivity: one month at ${now.toFixed(4)} gwei (18/12) = ${((545406014 * now) / 1e9).toFixed(3)} ETH, ${(now / price).toFixed(1)}x the 12/11 figure`);
