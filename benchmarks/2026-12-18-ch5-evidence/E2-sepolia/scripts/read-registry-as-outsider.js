// EC3: read a RootRegistry the way a person with no account does: a public RPC endpoint without an API key,
// the contract address, and nothing else. Read-only.
//
//   node read-registry-as-outsider.js <RootRegistry> --from=<block | ISO time before the deploy>
//        [--rpc=https://sepolia.gateway.tenderly.co] [--org="organization name of the authority"]
//        [--db=<database> [--plot=<propertyId>[,<propertyId>...]]]     compare with property_events / merkle_roots
//        [--json=<file>]
//
// Without --db no server of the registry is contacted at all. Exit code 1 when a check fails.
const fs = require('fs');
const { ethers, abi, sql, retry } = require('./lib');

const args = process.argv.slice(2);
const opt = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const address = args.find((a) => !a.startsWith('--'));
if (!ethers.isAddress(address) || !opt('from')) { console.error('usage: node read-registry-as-outsider.js <RootRegistry> --from=<block|ISO time> [--org=] [--db= --plot=] [--rpc=] [--json=]'); process.exit(2); }
const RPC = opt('rpc', 'https://sepolia.gateway.tenderly.co'); // keeps full log history; publicnode.com had only the last ~60,000 blocks (8 days) on 18/12/2026
const CHUNK = Number(opt('chunk', 1_400)); // Tenderly's limit without an access key
const DB = opt('db'), PLOTS = opt('plot', '').split(',').filter(Boolean), ORG = opt('org');
if (DB && !/^\w+$/.test(DB) || PLOTS.some((p) => !/^\d+$/.test(p))) { console.error('bad --db or --plot'); process.exit(2); }

const provider = new ethers.JsonRpcProvider(RPC, undefined, { batchMaxCount: 1 });
const iface = new ethers.Interface(abi('RootRegistry'));
const registry = new ethers.Contract(address, iface, provider);
const multicall = new ethers.Contract('0xcA11bde05977b3631167028862bE2a173976CA11',
  ['function aggregate3((address target,bool allowFailure,bytes callData)[]) view returns ((bool success,bytes returnData)[])'], provider);
const checks = [];
const check = (ok, text) => { checks.push({ ok, text }); console.log(`${ok ? 'OK  ' : 'FAIL'} ${text}`); };
const iso = (s) => new Date(Number(s) * 1000).toISOString().replace('.000', '');

/** First block at or after an ISO time (binary search on block timestamps). */
async function blockAt(time) {
  const target = Date.parse(time) / 1000;
  let lo = 0, hi = await retry(() => provider.getBlockNumber());
  while (lo < hi) { const mid = (lo + hi) >> 1; (await retry(() => provider.getBlock(mid))).timestamp < target ? (lo = mid + 1) : (hi = mid); }
  return lo;
}
/** Call one view function for many arguments in a few eth_calls. */
async function many(fn, list) {
  const out = [];
  for (let i = 0; i < list.length; i += 400) {
    const calls = list.slice(i, i + 400).map((v) => ({ target: address, allowFailure: false, callData: iface.encodeFunctionData(fn, [v]) }));
    out.push(...(await retry(() => multicall.aggregate3(calls))).map((r) => iface.decodeFunctionResult(fn, r.returnData)[0]));
  }
  return out;
}

(async () => {
  const from = /^\d+$/.test(opt('from')) ? Number(opt('from')) : await blockAt(opt('from'));
  const head = await retry(() => provider.getBlockNumber());
  console.log(`RootRegistry ${address}\nendpoint     ${RPC} (no key)\nread at      ${new Date().toISOString()}, blocks ${from}..${head}\n`);

  const events = [];
  for (let a = from; a <= head; a += CHUNK) {
    const logs = await retry(() => provider.getLogs({ address, fromBlock: a, toBlock: Math.min(a + CHUNK - 1, head) }));
    for (const l of logs) { const e = iface.parseLog(l); if (e) events.push({ name: e.name, args: e.args, block: l.blockNumber, tx: l.transactionHash }); }
  }
  const named = (n) => events.filter((e) => e.name === n);
  const roots = named('RootPublished'), revs = named('PropertyRevoked'), auths = named('AuthorityRegistered');
  const perEvent = {}; events.forEach((e) => (perEvent[e.name] = (perEvent[e.name] ?? 0) + 1));
  console.log('events:', JSON.stringify(perEvent), '\n');

  const revByVersion = new Map();
  for (const e of revs) { const v = Number(e.args.rootVersion); revByVersion.set(v, [...(revByVersion.get(v) ?? []), e]); }
  const history = await many('rootHistory', roots.map((e) => e.args.version));
  console.log('| version | root | publisher | time (UTC) | block | revocations | reason codes | tx |\n|---|---|---|---|---|---|---|---|');
  const table = roots.map((e) => {
    const v = Number(e.args.version), rv = revByVersion.get(v) ?? [], codes = {};
    rv.forEach((r) => (codes[r.args.reasonCode] = (codes[r.args.reasonCode] ?? 0) + 1));
    const row = { version: v, root: e.args.newRoot, publisher: e.args.publishedBy, time: iso(e.args.timestamp), block: e.block, revocations: rv.length, reasonCodes: codes, tx: e.tx };
    console.log(`| ${v} | ${row.root} | ${row.publisher} | ${row.time} | ${row.block} | ${rv.length} | ${Object.entries(codes).map(([c, k]) => `${c}: ${k}`).join(', ') || '-'} | ${row.tx} |`);
    return row;
  });
  console.log('');

  const [latest, version] = [await retry(() => registry.latestRoot()), Number(await retry(() => registry.rootVersion()))];
  check(roots.length === version && roots.every((e, i) => Number(e.args.version) === i + 1), `RootPublished covers every version 1..${version}`);
  check(roots.every((e, i) => e.args.previousRoot === (i ? roots[i - 1].args.newRoot : ethers.ZeroHash)), 'each event names the root of the version before it');
  check(roots.every((e, i) => history[i] === e.args.newRoot), `rootHistory(v) = root in the event, for all ${history.length} versions`);
  check(latest === roots.at(-1)?.args.newRoot, 'latestRoot = root of the last event');
  check(revs.every((e) => table.find((t) => t.version === Number(e.args.rootVersion))?.tx === e.tx), 'each PropertyRevoked is in the transaction that published its version');
  const revIds = revs.map((e) => e.args.propertyId), idSet = new Set(revIds.map(String));
  check(idSet.size === revs.length, `no plot is revoked twice (${revs.length} events, ${idSet.size} plots)`);
  if (revs.length) {
    check((await many('isRevoked', revIds)).every(Boolean), `isRevoked(id) = true for all ${revs.length} revoked plots`);
    const others = [...new Set(revIds.map((i) => String(i ^ 1n)))].filter((i) => !idSet.has(i));
    check((await many('isRevoked', others)).every((x) => !x), `isRevoked(id) = false for ${others.length} neighbouring ids with no event`);
  }

  console.log('\nauthorities and their anchored organization:');
  for (const e of auths) {
    const anchored = await retry(() => registry.authorityInstitute(e.args.account));
    const active = await retry(async () => registry.hasRole(await registry.STATE_AUTHORITY_ROLE(), e.args.account));
    console.log(`  ${e.args.account}  authorityInstitute ${anchored}  may publish now: ${active}  (registered in block ${e.block})`);
    check(anchored === e.args.instituteHash, 'authorityInstitute = hash in AuthorityRegistered');
    if (ORG) check(anchored === ethers.id(ORG), `authorityInstitute = keccak256("${ORG}")`);
  }
  check(roots.every((e) => auths.some((a) => a.args.account === e.args.publishedBy)), 'every publisher is a registered authority');
  const roles = Object.fromEntries(['DEFAULT_ADMIN_ROLE', 'STATE_AUTHORITY_ROLE', 'ATTESTER_ROLE'].map((r) => [r === 'DEFAULT_ADMIN_ROLE' ? ethers.ZeroHash : ethers.id(r), r]));
  for (const e of events.filter((x) => /^Role(Granted|Revoked)$/.test(x.name))) console.log(`  ${e.name} ${roles[e.args.role] ?? e.args.role} ${e.args.account} (block ${e.block})`);

  if (DB) {
    console.log(`\ncompared with database ${DB}:`);
    const dbRoots = sql(DB, 'select version, root, "txHash" from merkle_roots order by version');
    check(dbRoots.every(([v, r, t]) => { const c = table[v - 1]; return c && BigInt(c.root) === BigInt(r) && c.tx === t; }), `merkle_roots (${dbRoots.length} rows) = version, root and transaction on the chain`);
    const dbRev = sql(DB, `select "propertyId","rootVersion","reasonCode","detailHash" from (select r.*, c."rootVersion" from revocations r join change_sets c on c.id=r."changeSetId" where r.status='PUBLISHED') x`);
    const onChain = new Set(revs.map((e) => `${e.args.propertyId}|${e.args.rootVersion}|${e.args.reasonCode}|${e.args.detailHash}`));
    check(dbRev.length === revs.length && dbRev.every((r) => onChain.has(r.join('|'))), `published revocations in the database (${dbRev.length}) = PropertyRevoked events (id, version, reason code, detail hash)`);
    for (const plot of PLOTS) {
      const rows = sql(DB, `select kind,"rootVersion","txHash",coalesce(detail->>'reasonCode',''),coalesce(detail->>'detailHash','') from property_events where "propertyId"='${plot}' order by id`);
      console.log(`  plot ${plot}: ${rows.map(([k, v]) => `${k} v${v}`).join(', ') || 'no event'}`);
      check(rows.length > 0 && rows.every(([, v, t]) => table[v - 1]?.tx === t), `plot ${plot}: every event has the version and transaction of a root on the chain`);
      const revoked = rows.find(([k]) => k === 'REVOKED'), ev = revs.find((e) => String(e.args.propertyId) === plot);
      check(Boolean(revoked) === Boolean(ev) && (!ev || (Number(revoked[1]) === Number(ev.args.rootVersion) && (!revoked[3] || Number(revoked[3]) === Number(ev.args.reasonCode)) && (!revoked[4] || revoked[4] === ev.args.detailHash))),
        `plot ${plot}: ${ev ? 'the chain shows the same revocation' : 'no revocation on either side'}`);
    }
  }
  const failed = checks.filter((c) => !c.ok).length;
  console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
  if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify({ address, rpc: RPC, readAt: new Date().toISOString(), perEvent, table, checks }, null, 1));
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(String(e.shortMessage ?? e.message).slice(0, 500), e.info?.error ?? ''); process.exit(1); });
