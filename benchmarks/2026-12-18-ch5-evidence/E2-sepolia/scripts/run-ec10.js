// EC10 trial on the bench contracts (Sepolia, eth_call only): the same proof judged by the contract at chosen blocks
// and by the registry's off-chain check (POST /api/proof/verify, backend on 3002 over the cloned database).
//   RPC_URL=... node run-ec10.js <bundle dir of a round-5 plot (v6)> <bundle dir of a round-4 plot (v5)> <out dir>
// The bundles hold owner secrets: they stay outside the repository and are never printed. Only proof.json files are written.
const fs = require('fs');
const path = require('path');
const { ROOT, req, ethers, retry } = require('./lib');
const { verifyAtBlock } = require('./verify-proof-at-block');
const { buildOwnershipInput, buildMortgageInput } = req('./shared/circuitInputs.ts');
const { receiptToLURRecord } = req('./shared/receipt.ts');
const { generateGroth16Proof, getCircuitPaths } = req('./shared/zkpHelper.ts');

const VERIFIER = '0x0bE5EE780Cd46d8fB5449783D43067e7e35D4cD6', API = 'http://localhost:3002/api';
const [dirNow, dirOld, out] = process.argv.slice(2);
const provider = new ethers.JsonRpcProvider(process.env.RPC_URL, undefined, { batchMaxCount: 1 });
const read = (d, f) => JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
const now = () => BigInt(Math.floor(Date.now() / 1000));
const get = async (r) => { const x = await fetch(API + r); if (!x.ok) throw new Error(`${r}: http ${x.status}`); return x.json(); };

async function prove(type, dir, merkle, currentTimestamp) {
  const receipt = read(dir, 'receipt.json'), record = receiptToLURRecord(receipt.record), ownerSecret = BigInt(read(dir, 'secret.json').ownerSecret);
  const m = merkle ?? { leaf: receipt.leaf, siblings: receipt.merkleProof.siblings, pathIndices: receipt.merkleProof.pathIndices, merkleRoot: receipt.merkleRoot };
  const proof = { leaf: BigInt(m.leaf), siblings: m.siblings.map(BigInt), pathIndices: m.pathIndices, root: BigInt(m.merkleRoot) };
  const input = type === 'ownership' ? buildOwnershipInput({ record, ownerSecret, proof, currentTimestamp })
    : buildMortgageInput({ record, ownerSecret, proof, currentTimestamp, minRequiredRemainingTerm: 157680000n });
  const { wasmPath, zkeyPath } = getCircuitPaths(type, path.join(ROOT, 'blockchain'));
  return { circuitType: type, ...(await generateGroth16Proof(input, wasmPath, zkeyPath, type)) };
}
async function offChain(pkg) {
  const r = await fetch(`${API}/proof/verify`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...pkg, onChain: false }) });
  const b = await r.json();
  return r.ok ? (b.valid ? 'valid' : 'false') : (b.reason ?? b.message?.reason ?? `http ${r.status}`);
}
const rows = [];
async function row(name, pkg, block = 'latest', off = true) {
  const c = await verifyAtBlock(provider, VERIFIER, pkg, block);
  const r = { case: name, circuit: pkg.circuitType, block: c.block, blockTime: new Date(c.blockTime * 1000).toISOString(), proofAgeSeconds: c.proofAgeSeconds, onChain: c.result, args: c.args, offChain: off ? await offChain(pkg) : 'not comparable (past block)' };
  rows.push(r); console.log(`${name} | ${r.circuit} | block ${r.block} | age ${r.proofAgeSeconds}s | chain: ${r.onChain} | off-chain: ${r.offChain}`);
}
const save = (f, pkg) => fs.writeFileSync(path.join(out, f), JSON.stringify(pkg, null, 1));

(async () => {
  fs.mkdirSync(out, { recursive: true });
  // 1. A proof made while version 5 was current, judged at blocks around the two rounds that bound it.
  const inV5 = await retry(() => provider.getBlock(12119400)); // v5 published in block 12119376, v6 in 12119420
  const old = await prove('ownership', dirOld, null, BigInt(inV5.timestamp));
  save('proof-v5.json', old);
  for (const [n, b] of [['proof for v5, block before v5 was published', 12119375], ['proof for v5, while v5 was current (no attestation)', 12119400], ['proof for v5, block before v6', 12119419], ['proof for v5, block that published v6', 12119420]]) await row(n, old, b, false);
  await row('proof for v5, judged today (old root AND old time)', old);
  // 2. The old path with today's time: only the root is wrong.
  await row('old path, fresh time', await prove('ownership', dirOld, null, now()));
  // 3. Today's proof of a plot of the last round.
  const id = read(dirNow, 'receipt.json').propertyId;
  const merkle = await get(`/proof/${id}`);
  const staple = async (p) => { const a = await get(`/proof/${p}/attestation`); return { expiresAt: a.expiresAt, signature: a.signature }; };
  const attestation = await staple(id);
  const own = { ...(await prove('ownership', dirNow, merkle, now())), attestation }, mort = { ...(await prove('mortgage', dirNow, merkle, now())), attestation };
  save('proof-ownership.json', own); save('proof-mortgage.json', mort);
  const signedAt = Number(attestation.expiresAt) - 600;
  await row('attestation just signed', own);
  while ((await retry(() => provider.getBlock('latest'))).timestamp < signedAt) await new Promise((r) => setTimeout(r, 2000));
  await row('complete proof', own);
  await row('complete proof', mort);
  const { attestation: _a, ...bare } = own;
  await row('no attestation', bare);
  await row('attestation of another plot', { ...own, attestation: await staple(read(dirOld, 'receipt.json').propertyId) });
  const signals = [...own.publicSignals]; signals[1] = String(BigInt(signals[1]) + 1n);
  await row('propertyId changed after proving', { ...own, publicSignals: signals });
  const head = await retry(() => provider.getBlock('latest'));
  await row('complete proof, block 100 blocks earlier', own, head.number - 100, false);
  fs.writeFileSync(path.join(out, 'ec10-trial.json'), JSON.stringify({ ranAt: new Date().toISOString(), verifier: VERIFIER, attestationSignedAt: signedAt, rows }, null, 1));
  process.exit(0);
})().catch((e) => { console.error(String(e.stack ?? e).replaceAll(process.env.RPC_URL, '<SEPOLIA_RPC_URL>').slice(0, 800)); process.exit(1); });
