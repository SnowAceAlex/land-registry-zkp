// E1 (18-19/12/2026): write the three Chapter 5 figure CSVs straight from the raw bench files.
// Run: node make-figures.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const REPO = path.resolve(__dirname, '../../..');
const B = 'benchmarks/2026-11-12-hcmc-4.5M-final/data';
const json = (p) => JSON.parse(fs.readFileSync(path.join(REPO, p), 'utf8'));
const write = (name, rows) => {
  const cols = Object.keys(rows[0]);
  const bad = rows.flatMap((r) => Object.values(r)).filter((v) => /[,"\n]/.test(String(v)));
  assert.deepStrictEqual(bad, [], 'a cell needs quoting');
  fs.writeFileSync(path.join(__dirname, name), [cols.join(','), ...rows.map((r) => cols.map((c) => r[c]).join(','))].join('\n') + '\n');
  console.log(`${name}: ${rows.length} rows`);
};

// 1. gas of one round by number of revocations ------------------------------------------------
const STRUCT = 'blockchain/bench/results/2026-10-06-d82-pipeline/revocation-gas-post-glamsterdam.json';
const OLD = 'blockchain/bench/results/2026-10-06T10-56-29-279Z/month.json';
const DOC = 'docs/revocation-bitmap-explained.vi.md:130-131 (text only; no raw file)';
const CEIL = `${B}/phase2/revocation-ceiling-sepolia.txt:3`;
// First number captured by `re` in a text file, thousands separators removed.
const pick = (file, re) => {
  const m = re.exec(fs.readFileSync(path.join(REPO, file), 'utf8'));
  assert(m, `${re} not found in ${file}`);
  return Number(m[1].replace(/[.,]/g, ''));
};
const EXPLAINED = 'docs/revocation-bitmap-explained.vi.md', SPEC = 'docs/superpowers/specs/2026-10-26-revocation-bitmap-design.md';
const TESTS = `${B}/phase1/tests-blockchain.txt`;
const new989 = pick(EXPLAINED, /989 thửa, word nào cũng mới[^|]*\| ([\d.]+)/), old989 = pick(EXPLAINED, /989 thửa, word đã có \| ([\d.]+)/);
const ceilStruct = pick(SPEC, /Struct 4 slot[^|]*\| [\d.]+ \| (\d+)/), ceilSepolia = pick(`${B}/phase2/revocation-ceiling-sepolia.txt`, /ceiling: (\d+)/);
const ceilLocal = pick(TESTS, /ceiling: (\d+)/), oldLocal = pick(TESTS, /existing words: (\d+)/);
const publishLater = pick(`${B}/phase2/publish-random-roots.txt`, /"gasUsed":"(\d+)"/);
assert.deepStrictEqual([new989, old989, ceilStruct, ceilSepolia, ceilLocal, oldLocal, publishLater], [113197292, 16060652, 316, 1039, 641, 8860, 64339]);
const struct = json(STRUCT), rgS = json(`${B}/phase3-sepolia/round-gas.json`), rgH = json(`${B}/phase3-hardhat/round-gas.json`);
// eth_estimateGas of geth = floor(((G+2300)*64/63 + G-1)/2); recompute.js checks this on six mined rounds.
const real = (est) => Math.round(((est - 1167.75) * 126) / 127);
const base = real(struct.ladder.find((x) => x.n === 0).gas);
const mined = rgS.filter((r) => r.logs === 951);
assert.strictEqual(mined.length, 5);
const perNew = (mined[0].gasUsed - base) / 950;
const perOld = (old989 - base) / 989;
const l125 = real(struct.ladder.find((x) => x.n === 125).gas), perStruct = (l125 - base) / 125;
const gas = [];
const add = (series, network, n, g, kind, source) => gas.push({ series, network, revocations: n, gas: Math.round(g), kind, source });
const EST = 'derived from estimateGas (estimator margin removed)';
for (const [s] of [['bitmap_new_word'], ['bitmap_existing_word'], ['struct']])
  add(s, 'sepolia', 0, base, EST, `${STRUCT} ladder[n=0]`);
for (const r of mined) add('bitmap_new_word', 'sepolia', 950, r.gasUsed, 'mined transaction', `${B}/phase3-sepolia/round-gas.json day ${r.day}`);
add('bitmap_new_word', 'sepolia', 989, new989, 'mined transaction (first publish of that contract: about 291k above the line)', DOC);
add('bitmap_new_word', 'sepolia', ceilSepolia, base + ceilSepolia * perNew, 'derived: end of the line at the measured ceiling', CEIL);
add('bitmap_existing_word', 'sepolia', 989, old989, 'mined transaction', DOC);
add('bitmap_existing_word', 'sepolia', ceilSepolia, base + ceilSepolia * perOld, 'derived: end of the line; same execution part so same ceiling', CEIL);
for (const x of struct.ladder.filter((l) => l.n > 0)) add('struct', 'sepolia', x.n, real(x.gas), EST, `${STRUCT} ladder[n=${x.n}] = ${x.gas}`);
add('struct', 'sepolia', ceilStruct, base + ceilStruct * perStruct, 'derived: end of the line at the documented ceiling', 'docs/superpowers/specs/2026-10-26-revocation-bitmap-design.md:84 (text only; no raw file)');
for (const n of [0, ceilSepolia]) add('limit_block', 'sepolia', n, mined[0].blockGasLimit, 'block header', `${B}/phase3-sepolia/round-gas.json blockGasLimit`);
for (const n of [358, 359, 591]) {
  const g = rgH.filter((r) => r.logs === n + 1).map((r) => r.gasUsed).sort((a, b) => a - b);
  add('bitmap_new_word', 'local', n, g[Math.floor(g.length / 2)], `mined transactions (median of ${g.length})`, `${B}/phase3-hardhat/round-gas.json`);
}
for (const s of ['bitmap_new_word', 'bitmap_existing_word', 'struct']) add(s, 'local', 0, publishLater, 'mined transaction', `${B}/phase2/publish-random-roots.txt`);
add('bitmap_existing_word', 'local', 591, publishLater + 591 * oldLocal, 'derived: 8860 per revocation from estimateGas', `${B}/phase1/tests-blockchain.txt:128`);
add('struct', 'local', 150, json(OLD).perDay[0].gasUsed, 'mined transaction (gas rules before 06/10)', `${OLD} perDay[0]`);
for (const n of [0, ceilLocal]) add('limit_tx_2e24', 'local', n, 2 ** 24, 'protocol constant (EIP-7825)', `${B}/phase1/tests-blockchain.txt:126 (ceiling 641)`);
write('fig-gas-by-revocations.csv', gas);

// 2. latency by connections ---------------------------------------------------------------------
const ROUTE = { 'full-200': 'path', 'etag-304': 'path_304', attestation: 'attestation' };
const load = [];
for (const [dir, network] of [['phase3-sepolia', 'sepolia'], ['phase3-hardhat', 'local']]) {
  const root = path.join(REPO, B, dir, 'results');
  const runs = fs.readdirSync(root).flatMap((run) =>
    fs.readdirSync(path.join(root, run)).filter((f) => /^proof-load.*\.json$/.test(f)).map((f) => `${B}/${dir}/results/${run}/${f}`));
  for (const route of Object.keys(ROUTE)) for (const c of [1, 4, 16, 50]) {
    const hit = runs.map((f) => [f, json(f)]).filter(([, j]) => j.mode === route && j.concurrency === c);
    assert(hit.length <= 1, `two runs for ${route} c=${c}`);
    const [file, j] = hit[0] ?? ['not measured', null];
    load.push({
      network, route: ROUTE[route], connections: c,
      requests_per_second: j?.requestsPerSecond ?? '', p50_ms: j?.latencyMs.p50 ?? '', p95_ms: j?.latencyMs.p95 ?? '',
      p99_ms: j?.latencyMs.p99 ?? '', max_ms: j?.latencyMs.max ?? '', source: file,
    });
  }
}
assert.strictEqual(load.filter((r) => r.p50_ms === '').length, 2); // only the 304 route at 16 connections
write('fig-latency-by-connections.csv', load);

// 3. one working day by step ----------------------------------------------------------------------
const days = [];
for (const [dir, network] of [['phase3-sepolia', 'sepolia'], ['phase3-hardhat', 'local']])
  for (const d of json(`${B}/${dir}/month.json`).perDay) {
    const s = (ms) => (ms / 1000).toFixed(3);
    days.push({
      network, day: d.day, rounds: d.rounds, transfers: d.transfers, revocations: d.revocations, issuances: d.issuances,
      queue_s: s(d.queueMs), draft_s: s(d.draftMs), sign_s: s(d.signMs), confirm_s: s(d.confirmMs),
      total_s: s(d.queueMs + d.draftMs + d.signMs + d.confirmMs), gas: d.gasUsed,
    });
  }
assert.strictEqual(days.length, 27);
write('fig-day-by-step.csv', days);
