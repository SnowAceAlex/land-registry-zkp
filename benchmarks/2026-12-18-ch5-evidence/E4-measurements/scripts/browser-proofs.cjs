// EC7, EC4, EC5 in a real Chrome: proving time of the three circuits through the two portals, and
// every request those pages make. Writes URLs, field names and yes/no answers, never a secret.
//   BUNDLES=<dir> GOV_API_KEY=... PLAYWRIGHT=<path to playwright-core> OUT=<dir> node browser-proofs.cjs
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT);

const BASE = process.env.BASE ?? 'http://localhost:3000';
const API = process.env.API ?? 'http://localhost:3001';
const WARM = Number(process.env.WARM ?? 5);
const OUT = process.env.OUT;
const bundles = fs.readdirSync(process.env.BUNDLES).map((id) => ({
  id,
  files: ['receipt.json', 'secret.json'].map((f) => path.join(process.env.BUNDLES, id, f)),
  receipt: JSON.parse(fs.readFileSync(path.join(process.env.BUNDLES, id, 'receipt.json'), 'utf8')),
  secret: JSON.parse(fs.readFileSync(path.join(process.env.BUNDLES, id, 'secret.json'), 'utf8')),
}));

/** Times every worker request from the outside: creation of the worker to its answer. */
const hook = () => {
  window.__work = [];
  const Native = window.Worker;
  window.Worker = class extends Native {
    postMessage(message, ...rest) {
      const entry = { kind: message?.kind, circuit: message?.circuitType, start: performance.now() };
      this.addEventListener('message', (event) => {
        entry.ms = performance.now() - entry.start;
        entry.ok = event.data?.ok;
        window.__work.push(entry);
      });
      super.postMessage(message, ...rest);
    }
  };
};

/** Records each request of a context: where it went and the names of the fields it carried. */
function trace(context) {
  const log = [];
  context.on('request', (request) => {
    const url = new URL(request.url());
    if (!/^https?:$/.test(url.protocol)) return;
    const body = request.postData() ?? '';
    let fields = [];
    let rpc;
    try {
      const json = JSON.parse(body);
      const calls = Array.isArray(json) ? json : [json];
      if (calls[0]?.jsonrpc) rpc = calls.map((c) => c.method);
      else fields = Object.keys(json);
    } catch { /* no JSON body */ }
    log.push({
      // An RPC provider may carry its API key in the path: never write it out.
      method: request.method(), origin: url.origin, path: url.pathname.replace(/\/v\d+\/[\w-]{16,}/, '/<key>'), query: url.search.replace(/projectId=\w+/, 'projectId=<removed>'),
      rpc, fields, raw: `${request.url()}\n${JSON.stringify(request.headers())}\n${body}`,
    });
  });
  return log;
}

const forms = (value) => {
  const n = BigInt(value);
  return [n.toString(), n.toString(16)];
};
const carries = (entry, value) => forms(value).some((form) => entry.raw.toLowerCase().includes(form));
/** Requests that are not the page's own static files. */
const publicView = (log) =>
  log.filter((r) => r.origin !== BASE).map(({ raw, ...rest }) => ({ ...rest, bytes: raw.length }));
const summary = (log) => {
  const count = {};
  for (const r of log) {
    const key = r.origin === BASE
      ? `${r.method} ${BASE} (page and static files)`
      : `${r.method} ${r.origin}${r.path}${r.rpc ? ` ${r.rpc.join('+')}` : ''}`;
    count[key] = (count[key] ?? 0) + 1;
  }
  return count;
};
const lastProve = (page) =>
  page.evaluate(() => window.__work.filter((w) => w.kind === 'prove').at(-1));

async function residentProof(browser, bundle, type, download) {
  const context = await browser.newContext({ acceptDownloads: true, locale: 'en-GB' });
  await context.addInitScript(hook);
  const log = trace(context);
  const page = await context.newPage();
  await page.goto(`${BASE}/en/resident/proof`, { waitUntil: 'networkidle' });
  await page.setInputFiles('input[type=file]', bundle.files);
  const runs = [];
  let file;
  for (let run = 0; run <= WARM; run++) {
    const button = page.getByRole('button', { name: 'Generate proof', exact: true });
    await button.waitFor({ timeout: 60_000 });
    if (type === 'mortgage') await page.check('input[name=proof-type][value=mortgage]');
    const clicked = Date.now();
    await button.click();
    await page.getByRole('button', { name: 'Download proof.json' }).waitFor({ timeout: 120_000 });
    const clickToResultMs = Date.now() - clicked;
    const work = await lastProve(page);
    if (!work?.ok || work.circuit !== type) throw new Error(`unexpected worker answer for ${type}`);
    runs.push({ run: run === 0 ? 'cold' : `warm ${run}`, proveMs: Math.round(work.ms), clickToResultMs });
    if (run === WARM) {
      const [saved] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'Download proof.json' }).click(),
      ]);
      file = download;
      await saved.saveAs(file);
    } else {
      await page.getByRole('button', { name: 'Prove something else' }).click();
    }
  }
  await context.close();

  // EC5: the secret, and the fields that the proof hides, in any request of the page.
  const r = bundle.receipt.record ?? bundle.receipt;
  const hidden = ['address', 'certificateSerial', 'bookEntryNumber', 'landOrigin', 'validityPeriod']
    .map((name) => [name, r[name]])
    .filter(([, v]) => v !== undefined && v !== null && String(v).length > 3); // shorter ones match by chance
  return {
    type, propertyId: bundle.id, runs, file,
    requests: summary(log), external: publicView(log),
    secretInRequests: log.filter((e) => carries(e, bundle.secret.ownerSecret)).length,
    hiddenFieldsSearched: hidden.map(([name]) => name),
    hiddenInRequests: hidden.filter(([, v]) =>
      log.some((e) => e.origin !== BASE && decodeURIComponent(e.raw.replace(/%(?![0-9a-f]{2})/gi, '')).includes(String(v))),
    ).map(([name]) => name),
  };
}

async function verify(browser, file, shot) {
  const context = await browser.newContext({ locale: 'en-GB', viewport: { width: 1280, height: 1600 } });
  await context.addInitScript(hook);
  const log = trace(context);
  const page = await context.newPage();
  await page.goto(`${BASE}/en/resident/verify`, { waitUntil: 'networkidle' });
  await page.setInputFiles('input[type=file]', file);
  // The contract refuses an attestation signed after its newest block; WAIT_MS lets one more block pass.
  await page.waitForTimeout(Number(process.env.WAIT_MS ?? 0));
  const started = Date.now();
  const button = page.getByRole('button', { name: shot.label, exact: true });
  await button.click();
  // The page shows a provisional verdict while checks run; the button comes back when all have ended.
  await page.getByRole('button', { name: 'Reading proof...' }).waitFor({ state: 'visible', timeout: 5_000 }).catch(() => {});
  await button.waitFor({ timeout: 60_000 });
  const totalMs = Date.now() - started;
  await page.waitForLoadState('networkidle');
  const verdict = await page.evaluate(() =>
    document.body.innerText.split('\n').filter((l) => /accepted|rejected|inconclusive|not valid|passed|failed|unavailable|skipped/i.test(l)));
  const work = await page.evaluate(() => window.__work.filter((w) => w.kind === 'verify').map((w) => Math.round(w.ms)));
  await page.screenshot({ path: shot.path, fullPage: true });
  await context.close();
  return {
    totalMs, verifyWorkerMs: work, verdict,
    requests: summary(log), external: publicView(log),
    toRegistryServer: log.filter((r) => r.origin === API).length,
    transactions: log.filter((r) => r.rpc?.some((m) => /sendTransaction|sendRawTransaction/.test(m))).length,
  };
}

async function counter(browser, sellers) {
  const context = await browser.newContext({ locale: 'en-GB' });
  await context.addInitScript(hook);
  const log = trace(context);
  const page = await context.newPage();
  let issued = [];
  page.on('response', async (response) => {
    if (!/\/transfers\/preview/.test(response.url())) return;
    const body = await response.json().catch(() => null);
    if (body?.newOwnerSecret) issued.push(body.newOwnerSecret);
  });
  await page.goto(`${BASE}/en/government`, { waitUntil: 'networkidle' });
  await page.fill('#gov-api-key', process.env.GOV_API_KEY);
  await page.keyboard.press('Enter');
  await page.waitForURL(/operations/, { timeout: 60_000 });
  // A client navigation would keep the cache too; a fresh load matches an officer opening the page.
  await page.goto(`${BASE}/en/government/transfers`, { waitUntil: 'networkidle' });
  const runs = [];
  for (const [i, seller] of sellers.entries()) {
    await page.locator('input[type=file]').first().setInputFiles(seller.files);
    const button = page.getByRole('button', { name: 'Generate proof and submit' });
    await button.waitFor({ timeout: 60_000 });
    const clicked = Date.now();
    await button.click();
    await page.getByRole('button', { name: 'Start another transfer' }).waitFor({ timeout: 120_000 });
    const clickToResultMs = Date.now() - clicked;
    const work = await lastProve(page);
    if (!work?.ok || work.circuit !== 'transfer') throw new Error('unexpected worker answer for transfer');
    runs.push({ run: i === 0 ? 'cold' : `warm ${i}`, proveMs: Math.round(work.ms), clickToResultMs });
    await page.getByRole('button', { name: 'Start another transfer' }).click();
  }
  await context.close();
  const where = (value) => log.filter((e) => carries(e, value)).map((e) => `${e.method} ${e.path} [${e.fields.join(', ')}]`);
  return {
    type: 'transfer', runs, requests: summary(log), external: publicView(log),
    sellerSecretInRequests: sellers.flatMap((s) => where(s.secret.ownerSecret)),
    buyerSecretInRequests: [...new Set(issued.flatMap(where))], buyerSecretsIssued: issued.length,
  };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: process.env.HEADLESS === '1' });
  const parse = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../../web-app/frontend/src/i18n/dictionaries/en.json'), 'utf8')).residentVerify.parse;
  const report = {
    at: new Date().toISOString(), browser: `Chrome ${browser.version()}`,
    machine: { cpu: os.cpus()[0].model.trim(), threads: os.cpus().length, ramGb: Math.round(os.totalmem() / 2 ** 30) },
    note: 'cold = new browser profile, artifacts fetched from localhost; warm = same page again, HTTP cache filled',
  };
  const [owner, ...sellers] = bundles;
  const tmp = process.env.BUNDLES_TMP ?? os.tmpdir();
  report.ownership = await residentProof(browser, owner, 'ownership', path.join(tmp, 'ownership.proof.json'));
  report.verifyOwnership = await verify(browser, report.ownership.file, { label: parse, path: path.join(OUT, 'verify-ownership.png') });
  report.mortgage = await residentProof(browser, owner, 'mortgage', path.join(tmp, 'mortgage.proof.json'));
  report.verifyMortgage = await verify(browser, report.mortgage.file, { label: parse, path: path.join(OUT, 'verify-mortgage.png') });
  report.transfer = await counter(browser, sellers.slice(0, WARM + 1));
  delete report.ownership.file;
  delete report.mortgage.file;
  fs.writeFileSync(path.join(OUT, 'browser-proofs.json'), JSON.stringify(report, null, 2));
  for (const type of ['ownership', 'mortgage', 'transfer'])
    console.log(type, JSON.stringify(report[type].runs.map((r) => [r.run, r.proveMs, r.clickToResultMs])));
  await browser.close();
})().catch((error) => { console.error(error.message); process.exit(1); });
