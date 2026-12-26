// What one month of city rounds would have cost on every day since 1 September, for the current and the old contract.
//   node month-cost.mjs <data dir>      reads gas-price/{daily,eth-usd-daily}.csv, writes gas-price/month-cost.csv + month-cost-summary.json
import fs from 'node:fs';
const d = process.argv[2], csv = (f) => { const [h, ...r] = fs.readFileSync(`${d}/gas-price/${f}`, 'utf8').trim().split('\n').map((l) => l.split(',')); return r.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const read = (f) => JSON.parse(fs.readFileSync(`${d}/${f}`));
// Measured gas of the month (20,890 revocations): the full benchmark when it exists, else the gas-only replay of the same workload.
const full = fs.existsSync(`${d}/phase3-hardhat/round-gas.json`) ? read('phase3-hardhat/round-gas.json').summary.totalGas : Number(read('gas-replay/bitmap-1-22.json').gas);
const old = ['old-struct-1-11', 'old-struct-12-22'].reduce((a, f) => a + Number(read(`gas-replay/${f}.json`).gas), 0);
const THESIS_USD = 2042.975; // the fixed ether price of tab:month-price
const usd = new Map(csv('eth-usd-daily.csv').map((r) => [r.day_utc, Number(r.close)]));
const rows = csv('daily.csv').filter((r) => Number(r.blocks) > 6500).map((r) => { const g = Number(r.price_gwei), eth = (full * g) / 1e9; return { day: r.day_utc, gwei: g, eth, usdFixed: eth * THESIS_USD, ethUsd: usd.get(r.day_utc), usdOfDay: eth * usd.get(r.day_utc), oldEth: (old * g) / 1e9, oldUsdFixed: (old * g * THESIS_USD) / 1e9 }; });
fs.writeFileSync(`${d}/gas-price/month-cost.csv`, 'day_utc,price_gwei,cost_eth,cost_usd_at_2043,eth_usd_close,cost_usd_of_day,old_design_eth,old_design_usd_at_2043\n' + rows.map((r) => [r.day, r.gwei.toFixed(4), r.eth.toFixed(4), r.usdFixed.toFixed(0), r.ethUsd, r.usdOfDay.toFixed(0), r.oldEth.toFixed(4), r.oldUsdFixed.toFixed(0)].join(',')).join('\n') + '\n');
// Standard definitions: the median of an even count is the mean of the two middle values; other quantiles are nearest-rank (at least p of the values are at or below).
const quant = (s, p) => (p === 0.5 && s.length % 2 === 0 ? (s[s.length / 2 - 1] + s[s.length / 2]) / 2 : s[Math.max(0, Math.ceil(p * s.length) - 1)]);
const dist = (k) => { const s = rows.map((r) => r[k]).sort((a, b) => a - b); return Object.fromEntries([['min', 0], ['p10', 0.1], ['p25', 0.25], ['median', 0.5], ['p75', 0.75], ['p90', 0.9], ['max', 1]].map(([n, p]) => { const x = quant(s, p); return [n, { value: +x.toFixed(4), day: rows.find((r) => r[k] === x)?.day ?? 'between two days' }]; })); };
const res = { gasMonth: full, gasMonthOldDesign: old, ratio: +(old / full).toFixed(3), days: rows.length, from: rows[0].day, to: rows.at(-1).day, gwei: dist('gwei'), eth: dist('eth'), usdFixed: dist('usdFixed'), usdOfDay: dist('usdOfDay'), oldDesignUsdFixed: dist('oldUsdFixed'), daysAbove1gwei: rows.filter((r) => r.gwei > 1).map((r) => r.day), daysBelow0_2: rows.filter((r) => r.gwei < 0.2).length };
fs.writeFileSync(`${d}/gas-price/month-cost-summary.json`, JSON.stringify(res, null, 1)); console.log(JSON.stringify(res, null, 1));
