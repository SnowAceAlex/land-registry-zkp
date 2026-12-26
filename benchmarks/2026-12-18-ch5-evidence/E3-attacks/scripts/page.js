// Drives the real resident pages (next dev on 3010, pinned to the local deployment) in headless Chrome.
//   node page.js cases   <casesDir>                 every case file on the verification page
//   node page.js rpcdown <casesDir> <bundleDir>     the same page with every request to the RPC node refused
//   node page.js partial <casesDir>                 the node answers the root read but fails on one later read
//   node page.js server  <bundleDir> <proofOut>     the proof page with the registry server refused, at two moments
//   node page.js verify  <file> [receipt.json]      one file, full text of the page
// PLAYWRIGHT: folder of a playwright-core install. No dependency is added to the repo.
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT);
const fs = require('fs');
const RPC = 'http://127.0.0.1:8545/**';
const API = 'http://localhost:3003/**';
const BASE = 'http://localhost:3010/en/resident';

const REASONS = {
  'Proof has expired': 'StaleTimestamp', 'Proof is invalid': 'InvalidProof', 'Proof refers to an older registry state': 'RootMismatch',
  'The registry confirmation has expired': 'AttestationExpired', 'The proof lacks a valid registry confirmation': 'InvalidAttestation',
};
async function settle(page) {
  await page.waitForTimeout(600);
  await page.waitForFunction(() => !/Checking\.\.\.|Reading proof\.\.\./.test(document.body.innerText), null, { timeout: 120000 });
  await page.waitForTimeout(600);
}
async function verify(page, file, receipt) {
  await page.goto(BASE + '/verify');
  await page.waitForTimeout(700);
  if (receipt) await page.getByRole('tab', { name: 'Issuer audit' }).click();
  await page.locator('input[type=file]').first().setInputFiles(file);
  if (receipt) await page.locator('input[type=file]').nth(1).setInputFiles(receipt);
  await page.getByRole('button', { name: 'Verify proof' }).click();
  await settle(page);
  return page.locator('main').innerText();
}
function read(text) {
  const verdict = (text.match(/Verdict: ([^\n]+)/) || [])[1] || 'no verdict (file refused)';
  const title = Object.keys(REASONS).find((r) => text.includes(r));
  const states = [...text.matchAll(/\n(Passed|Failed|Could not check|Waiting|Not applicable)(?=\n|$)/g)].map((m) => m[1]).slice(0, 5).join(' | ');
  return { verdict, reason: title ? REASONS[title] : '', states };
}
(async () => {
  const [mode, a, b] = process.argv.slice(2);
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await (await browser.newContext()).newPage();
  const names = (d) => fs.readdirSync(d).filter((f) => f.endsWith('.json')).sort();
  if (mode === 'cases') {
    console.log('case,page_verdict,page_reason,checks (time | proof | root | attestation | contract)');
    for (const n of names(a)) { const r = read(await verify(page, path.join(a, n))); console.log([n.replace('.json', ''), r.verdict, r.reason, r.states].join(',')); }
  } else if (mode === 'rpcdown') {
    let refused = 0;
    await page.route(RPC, (r) => { refused++; return r.abort('connectionrefused'); });
    console.log('RPC node unreachable (every request to 127.0.0.1:8545 refused)\ncase,tab,page_verdict,page_reason,checks (time | proof | root | attestation | contract)');
    for (const n of ['01-genuine-ownership.json', '03-genuine-transfer.json', '12-old-root.json', '14-no-attestation.json', '17-attestation-by-a-stranger.json', '13-bad-proof-edited-plot.json', '10-stale-time.json']) {
      const r = read(await verify(page, path.join(a, n))); console.log([n.replace('.json', ''), 'standard', r.verdict, r.reason, r.states].join(','));
    }
    const t = await verify(page, path.join(a, '01-genuine-ownership.json'), path.join(b, 'receipt.json')); const r = read(t);
    console.log(['01-genuine-ownership', 'issuer audit', r.verdict, r.reason, r.states].join(','));
    console.log('refused requests:', refused, '\n\n--- full page text, issuer audit tab\n' + t);
    const t2 = await verify(page, path.join(a, '12-old-root.json')); console.log('\n--- full page text, 12-old-root, standard tab\n' + t2);
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true });
  } else if (mode === 'partial') {
    // The node answers some reads and fails others. VERIFIER / REGISTRY: contract addresses; hasRole(bytes32,address) = 0x91d14854.
    const hit = { verifier: (d) => d.toLowerCase().includes(process.env.VERIFIER.toLowerCase().slice(2)), hasRole: (d) => d.includes('"0x91d14854') };
    console.log('what fails,how,case,page_verdict,page_reason,checks (time | proof | root | attestation | contract)');
    for (const [what, how, n] of [
      ['verifier', 'refused', '01-genuine-ownership.json'], ['verifier', 'refused', '02-genuine-cleantitle.json'], ['verifier', 'refused', '03-genuine-transfer.json'],
      ['verifier', 'revert without data', '01-genuine-ownership.json'], ['verifier', 'refused', '17-attestation-by-a-stranger.json'],
      ['hasRole', 'refused', '01-genuine-ownership.json'], ['hasRole', 'refused', '17-attestation-by-a-stranger.json']]) {
      let hits = 0;
      const handler = async (r) => {
        const d = r.request().postData() || '';
        if (!hit[what](d)) return r.continue();
        hits++;
        if (how === 'refused') return r.abort('connectionrefused');
        return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ jsonrpc: '2.0', id: JSON.parse(d).id, error: { code: -32000, message: 'execution reverted' } }) });
      };
      await page.route(RPC, handler);
      const t = await verify(page, path.join(a, n)); const r = read(t);
      console.log([what === 'verifier' ? 'verify call on LandRegistryVerifier' : 'hasRole read', how, n.replace('.json', ''), r.verdict, r.reason, r.states].join(',') + `  [intercepted ${hits}]`);
      await page.unroute(RPC, handler);
      if (process.env.SHOT && n.startsWith('17') && what === 'hasRole') await page.screenshot({ path: process.env.SHOT, fullPage: true });
    }
  } else if (mode === 'server') {
    const files = ['receipt.json', 'secret.json'].map((f) => path.join(a, f));
    const load = async () => { await page.goto(BASE + '/proof'); await page.waitForTimeout(900); await page.locator('input[type=file]').first().setInputFiles(files); };
    const down = () => page.route(API, (r) => r.abort('connectionrefused'));
    await down(); await load(); await page.waitForTimeout(4000);
    let t = await page.locator('main').innerText();
    console.log('=== server unreachable before the bundle is loaded; "Generate" button present:', await page.getByRole('button', { name: /Generate/ }).count(), '\n' + t.replace(/Record details[\s\S]*?(?=Certificate details match)/, ''));
    await page.unroute(API); await load(); await page.getByRole('button', { name: /Generate/ }).waitFor({ timeout: 60000 });
    console.log('\n=== server reachable while loading, then unreachable when the holder presses Generate');
    await down(); await page.getByRole('button', { name: /Generate/ }).click(); await page.waitForTimeout(5000);
    t = await page.locator('main').innerText();
    console.log('proof offered for download:', await page.getByRole('button', { name: /Download/ }).count() + await page.getByRole('link', { name: /Download/ }).count(), '\n' + t.slice(-900));
    await page.unroute(API);
    const g = page.getByRole('button', { name: /Generate/ }); if (await g.count()) await g.click();
    const dl = page.getByRole('button', { name: /Download/ }).first(); await dl.waitFor({ timeout: 90000 });
    const [file] = await Promise.all([page.waitForEvent('download'), dl.click()]); await file.saveAs(b);
    console.log('\n=== server back: proof generated and saved as', file.suggestedFilename());
    await down(); const r = read(await verify(page, b));
    console.log('=== server unreachable again, the same proof on the verification page:', JSON.stringify(r));
  } else if (mode === 'lookup') {
    await page.goto(BASE + '/lookup'); await page.waitForTimeout(900);
    await page.locator('input').first().fill(a); await page.keyboard.press('Enter'); await page.waitForTimeout(5000);
    console.log(await page.locator('main').innerText());
  } else {
    const t = await verify(page, a, b); console.log(JSON.stringify(read(t)) + '\n' + t);
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true });
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
