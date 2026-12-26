// Copies N owner bundles (receipt.json + secret.json) of the latest round out of a ch5 clone into
// a folder OUTSIDE the repo: they hold owner secrets.
//   DATABASE_URL=<clone> N=8 OUT=<dir outside the repo> node extract-bundles.cjs
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');
const ROOT = path.resolve(__dirname, '../../../..');
const { Client } = createRequire(path.join(ROOT, 'web-app/backend/package.json'))('pg');
const { unzipSync } = createRequire(path.join(ROOT, 'web-app/frontend/package.json'))('fflate');

const OUT = path.resolve(process.env.OUT);
if (OUT.toLowerCase().startsWith(ROOT.toLowerCase())) throw new Error('OUT must be outside the repo');
if (!/land_registry_ch5_/.test(process.env.DATABASE_URL ?? '')) throw new Error('ch5 clone only');

(async () => {
  const db = new Client({ connectionString: process.env.DATABASE_URL.replace(/\?.*$/, '') });
  await db.connect();
  // Holders who can make all three proofs: issued and free of encumbrance.
  const { rows } = await db.query(
    `SELECT "changeSetId" AS id, zip FROM change_set_archives WHERE zip IS NOT NULL ORDER BY "changeSetId" DESC, id LIMIT 5`,
  );
  const ids = [];
  for (const row of rows) {
    const files = unzipSync(new Uint8Array(row.zip));
    for (const name of Object.keys(files).filter((f) => f.endsWith('receipt.json'))) {
      if (ids.length >= Number(process.env.N ?? 8)) break;
      const receipt = JSON.parse(Buffer.from(files[name]).toString('utf8'));
      const { rows: live } = await db.query(
        `SELECT status, "encumbranceStatus" AS e, "tenureType" AS t FROM properties WHERE "propertyId" = $1`,
        [receipt.propertyId],
      );
      if (live[0]?.status !== 'ISSUED' || live[0].e !== 'FREE') continue;
      const dir = path.join(OUT, receipt.propertyId);
      fs.mkdirSync(dir, { recursive: true });
      const base = name.slice(0, -'receipt.json'.length);
      for (const part of ['receipt.json', 'secret.json'])
        fs.writeFileSync(path.join(dir, part), files[base + part]);
      ids.push({ propertyId: receipt.propertyId, round: row.id, tenure: live[0].t });
    }
  }
  console.log(JSON.stringify(ids));
  await db.end();
})().catch((error) => { console.error(error); process.exit(1); });
