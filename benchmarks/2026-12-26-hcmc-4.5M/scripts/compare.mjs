// Two city runs side by side: node scripts/compare.mjs   (run in the benchmark folder; writes data/compare.json)
import fs from 'node:fs';
import assert from 'node:assert';

const NOV = '../2026-11-12-hcmc-4.5M-final/data', DEC = 'data';
const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
const p50 = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const s1 = (ms) => +(ms / 1000).toFixed(1);
assert.equal(p50([3, 1, 2]), 2);
assert.equal(p50([1, 2, 3, 4]), 2.5);

function stage(dir) {
  if (!read(`${dir}/month.json`)) return null;
  const m = JSON.parse(read(`${dir}/month.json`)), d = m.perDay, full = d.slice(1); // day 1 has no issuances
  const time = (x) => x.queueMs + x.draftMs + x.signMs + x.confirmMs, sum = (k) => d.reduce((a, x) => a + x[k], 0);
  const rg = JSON.parse(read(`${dir}/round-gas.json`)), rows = (rg.rows ?? rg).filter((r) => r.day > 0), gas = rows.map((r) => r.gasUsed);
  assert.equal(gas.reduce((a, b) => a + b, 0), Number(m.totalGas)); // receipts agree with the harness
  const rss = read(`${dir}/backend-rss.csv`).trim().split('\n').map((l) => Number(l.split(',')[1])).filter((x) => x > 0);
  const load = [...read(`${dir}/proof-load.txt`).matchAll(/concurrency (\d+)(, conditional)?[\s\S]*?req\/s\s*: ([\d.]+)[\s\S]*?p50 (\d+) \/ p95 (\d+) \/ p99 (\d+)[\s\S]*?report\s*: .*proof-load-(\w+)/g)]
    .map((x) => ({ route: x[7], c: +x[1], reqPerSec: +x[3], p50: +x[4], p95: +x[5], p99: +x[6] }));
  const total = read(`${dir}/confirm-breakdown.txt`).match(/"total": ([\d.]+)/);
  return {
    at: m.at, days: d.length, rounds: rows.length, gas: Number(m.totalGas), gasPerRound: [Math.min(...gas), Math.max(...gas)], gasPerDay: [Math.min(...d.map((x) => +x.gasUsed)), Math.max(...d.map((x) => +x.gasUsed))],
    transfers: sum('transfers'), revocations: sum('revocations'), issuances: sum('issuances'), leftInQueue: d.at(-1).deferredRevocations,
    seconds: { day: s1(p50(full.map(time))), dayRange: [s1(Math.min(...full.map(time))), s1(Math.max(...full.map(time)))], queue: s1(p50(full.map((x) => x.queueMs))), draft: s1(p50(full.map((x) => x.draftMs))), sign: s1(p50(full.map((x) => x.signMs))), confirm: s1(p50(full.map((x) => x.confirmMs))) },
    backendMemMb: rss.length ? { mean: Math.round(rss.reduce((a, b) => a + b, 0) / rss.length / 1024), peak: Math.round(Math.max(...rss) / 1024) } : null,
    confirmMsPerPlot: total ? +(+total[1]).toFixed(1) : null, load, db: read(`${dir}/db-size-after.txt`).match(/^db\|(.*)$/m)?.[1] ?? null,
    feeEth: rows[0].feeEth === undefined ? null : +rows.reduce((a, r) => a + Number(r.feeEth), 0).toFixed(6), deployGas: rg.summary?.deployContractsGas ?? null,
    firstRootGas: Number(read(`${dir}/genesis.txt`).match(/"gasUsed":"?(\d+)/)?.[1] ?? 0) || null,
  };
}
const out = Object.fromEntries(['hardhat', 'sepolia'].map((s) => [s, { nov: stage(`${NOV}/phase3-${s}`), dec: stage(`${DEC}/phase3-${s}`) }]));
fs.writeFileSync('data/compare.json', JSON.stringify(out, null, 1));
for (const [s, r] of Object.entries(out)) {
  console.log(`\n== ${s}`);
  for (const k of Object.keys(r.nov)) console.log(k.padEnd(18), '| 12/11', JSON.stringify(r.nov[k]), '\n'.padEnd(19), '| 26/12', JSON.stringify(r.dec?.[k] ?? null));
}
