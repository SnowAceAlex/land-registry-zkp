// Shared by the E2 scripts. Dependencies resolve from blockchain/, so nothing is installed here.
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../../..');
const req = require('module').createRequire(path.join(ROOT, 'blockchain/package.json'));
const { ethers } = req('ethers');
const abi = (name) => req(`./artifacts/contracts/${name}.sol/${name}.json`).abi;
/** Read-only query through psql; returns rows of fields. */
const sql = (db, q) =>
  execFileSync('docker', ['exec', 'land_registry_postgres', 'psql', '-U', 'postgres', '-d', db, '-At', '-F', '\t', '-c', q],
    { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').filter(Boolean).map((l) => l.split('\t'));
const retry = async (fn, n = 5) => {
  for (let i = 1; ; i++) try { return await fn(); } catch (e) { if (i >= n) throw e; await new Promise((r) => setTimeout(r, 1500 * i)); }
};
module.exports = { ROOT, req, ethers, abi, sql, retry };
