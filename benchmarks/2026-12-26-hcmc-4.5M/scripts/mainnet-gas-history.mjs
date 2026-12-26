// Gas price of the Ethereum main network, every block from FROM to now, read-only through public nodes.
//   node mainnet-gas-history.mjs <out dir> [from=2026-09-01]      (restartable: chunks are cached in chunks.jsonl; EXTEND=1 reads on to the newest block)
// "price" of a window = median base fee + median of the blocks' median tips: the definition of tab:month-price.
import fs from 'node:fs';
const [out, from = '2026-09-01'] = process.argv.slice(2);
const NODES = ['https://eth.drpc.org', 'https://rpc.mevblocker.io'];
const PER_NODE = 5, DEADLINE = Date.now() + 75_000;
const g = (x) => Number(BigInt(x)) / 1e9, hex = (n) => '0x' + n.toString(16), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(url, method, params) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(8000) });
  const j = await r.json();
  if (!j.result) throw new Error(j.error?.message ?? 'no result');
  return j.result;
}
const any = async (method, params) => { for (let i = 0; i < 16; i++) try { return await call(NODES[i % NODES.length], method, params); } catch { await sleep(150); } throw new Error('no node: ' + method); };
const timeOf = async (n) => parseInt((await any('eth_getBlockByNumber', [hex(n), false])).timestamp);

const cache = `${out}/chunks.jsonl`, have = new Map();
if (fs.existsSync(cache)) for (const l of fs.readFileSync(cache, 'utf8').trim().split('\n')) { const c = JSON.parse(l); have.set(c.a, c); }
const head = have.size && !process.env.EXTEND ? Math.max(...[...have.values()].map((c) => c.head)) : parseInt(await any('eth_blockNumber', []));
for (const [a, c] of have) if (c.base.length < Math.min(1024, head - a + 1)) have.delete(a); // the open chunk of an earlier run
const start = Date.parse(from + 'T00:00:00Z') / 1000, now = await timeOf(head);
// 12 s slots with few missed: two corrections land on the first block of `from` within seconds.
let first = head - Math.round((now - start) / 12); for (let i = 0; i < 4; i++) first += Math.round((start - (await timeOf(first))) / 12.05);
if (have.size) first = Math.min(...have.keys());
const todo = []; for (let a = first; a <= head; a += 1024) if (!have.has(a)) todo.push(a);
const failures = {};
await Promise.all(NODES.flatMap((url) => Array.from({ length: PER_NODE }, async () => {
  let wait = 200;
  while (todo.length && Date.now() < DEADLINE) {
    const a = todo.shift(), b = Math.min(a + 1023, head);
    try {
      const f = await call(url, 'eth_feeHistory', [hex(b - a + 1), hex(b), [50]]);
      if (parseInt(f.oldestBlock) !== a || f.reward?.length !== b - a + 1) throw new Error('short answer');
      const c = { a, head, base: f.baseFeePerGas.slice(0, b - a + 1).map((x) => +g(x).toFixed(6)), tip: f.reward.map((r) => +g(r[0]).toFixed(6)) };
      have.set(a, c); fs.appendFileSync(cache, JSON.stringify(c) + '\n'); wait = 200;
    } catch (e) { todo.push(a); failures[url] = (failures[url] ?? 0) + 1; await sleep(wait); wait = Math.min(wait * 2, 5000); }
  }
})));
console.log(`chunks ${have.size}, missing ${todo.length}, refused per node ${JSON.stringify(failures)}`);
if (todo.length) { console.log('INCOMPLETE: run again to continue'); process.exit(2); }

// Time of a block: interpolated between anchors every ~3.5 days.
const anchors = []; for (let n = first; n < head; n += 25600) anchors.push(n); anchors.push(head);
const times = await Promise.all(anchors.map(timeOf));
const at = (n) => { let i = Math.min(Math.floor((n - first) / 25600), anchors.length - 2); return times[i] + ((times[i + 1] - times[i]) * (n - anchors[i])) / (anchors[i + 1] - anchors[i]); };
const rows = [...have.values()].sort((x, y) => x.a - y.a).flatMap((c) => c.base.map((base, k) => ({ n: c.a + k, t: at(c.a + k), base, tip: c.tip[k] })));

// Standard definitions: the median of an even count is the mean of the two middle values; other quantiles are nearest-rank (at least p of the values are at or below).
const quant = (s, p) => (p === 0.5 && s.length % 2 === 0 ? (s[s.length / 2 - 1] + s[s.length / 2]) / 2 : s[Math.max(0, Math.ceil(p * s.length) - 1)]);
const med = (a, p = 0.5) => quant(Float64Array.from(a).sort(), p);
const group = (key) => { const m = new Map(); for (const r of rows) { const k = key(r); (m.get(k) ?? m.set(k, []).get(k)).push(r); } return m; };
const price = (rs) => med(rs.map((r) => r.base)) + med(rs.map((r) => r.tip));
const iso = (t) => new Date(t * 1000).toISOString();
const csv = (name, keyName, m) => fs.writeFileSync(`${out}/${name}.csv`, `${keyName},blocks,base_p10,base_p50,base_p90,tip_p50,price_gwei\n` +
  [...m].map(([k, rs]) => { const b = rs.map((r) => r.base); return [k, rs.length, ...[med(b, 0.1), med(b), med(b, 0.9), med(rs.map((r) => r.tip)), price(rs)].map((x) => x.toFixed(4))].join(','); }).join('\n') + '\n');
const byDay = group((r) => iso(r.t).slice(0, 10));
csv('daily', 'day_utc', byDay); csv('hourly', 'hour_utc', group((r) => iso(r.t).slice(0, 13)));

// The four windows printed in the thesis, re-read block by block. The raw files name the last block of a window;
// the report of 6/10 names the first one ("từ block 26.132.786"), hence + 1023.
const windows = { '29/9': [26082567, 1.2], '6/10': [26132786 + 1023, 0.633], '12/11': [26397153, 0.05], '18/12': [26658575, 0.437], now: [head, null] };
const win = Object.entries(windows).map(([day, [last, thesis]]) => { const rs = rows.filter((r) => r.n > last - 1024 && r.n <= last), full = byDay.get(iso(rs.at(-1).t).slice(0, 10));
  return { day, lastBlock: last, fromUtc: iso(rs[0].t).slice(0, 16), toUtc: iso(rs.at(-1).t).slice(0, 16), base: +med(rs.map((r) => r.base)).toFixed(4), tip: +med(rs.map((r) => r.tip)).toFixed(4), price: +price(rs).toFixed(4), thesis, wholeDay: +price(full).toFixed(4), wholeDayBlocks: full.length }; });
const last24h = rows.slice(-7200);
const days = [...byDay].filter(([, rs]) => rs.length > 6500).map(([d, rs]) => [d, +price(rs).toFixed(4)]).sort((x, y) => x[1] - y[1]);
const q = (p) => { const x = quant(days.map((d) => d[1]), p); return [days.find((d) => d[1] === x)?.[0] ?? 'between two days', +x.toFixed(5)]; };
const summary = { readAt: new Date().toISOString(), blocks: rows.length, firstBlock: first, lastBlock: head, from: iso(rows[0].t), to: iso(rows.at(-1).t), windows: win,
  allBlocksPrice: +price(rows).toFixed(4), last24h: { from: iso(last24h[0].t), price: +price(last24h).toFixed(4) }, fullDays: days.length, dailyPrice: { min: q(0), p10: q(0.1), p25: q(0.25), median: q(0.5), p75: q(0.75), p90: q(0.9), max: q(1) } };
fs.writeFileSync(`${out}/summary.json`, JSON.stringify(summary, null, 1)); console.log(JSON.stringify(summary, null, 1));
