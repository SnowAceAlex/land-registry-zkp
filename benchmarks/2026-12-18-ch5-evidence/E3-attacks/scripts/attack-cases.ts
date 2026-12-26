/**
 * Builds proofs with one or two defects and asks the API and the contract about each.
 *
 *   ts-node attack-cases.ts prepare <bundle206> <outDir>     before the next round: proofs against the old root
 *   ts-node attack-cases.ts build <bundle206> <bundle223> <outDir>   after it: proofs against the new root + the case files
 *   ts-node attack-cases.ts race <bundle> <n>              (1b) how long the contract refuses a fresh attestation
 *   ts-node attack-cases.ts one <bundle> <outDir> <name>     one genuine proof, attestation fetched now
 *   counter | forge | theft | impostor | falsetree | guess               see the comment above each function
 *   ts-node attack-cases.ts disclose <file> <bundle> <label> (EC6) what a proof file contains
 *   ts-node attack-cases.ts check <outDir> <csv>             every case file -> API (onChain:false) and contract eth_call
 *
 * Case files hold only what a verifier would receive: proof, public signals, attestation.
 */
import * as fs from 'fs';
import * as path from 'path';
import { createRequire } from 'module';

const ROOT = path.resolve(__dirname, '../../../..');
const BC = path.join(ROOT, 'blockchain');
const req = createRequire(path.join(BC, 'package.json'));
const { ethers } = req('ethers');
const S = (m: string) => req(path.join(BC, 'shared', m));
const { buildOwnershipInput, buildMortgageInput, buildTransferInput } = S('circuitInputs');
const { receiptToLURRecord } = S('receipt');
const { generateGroth16Proof, getCircuitPaths } = S('zkpHelper');
const { toSolidityCalldata } = S('solidityCalldata');
const { statusAttestationTypedData, attestationMessageFromSignals } = S('statusAttestation');
const { loadDeployment } = S('deployments');
const { LandRegistryVerifier__factory } = req(path.join(BC, 'typechain-types'));

const API = process.env.API_BASE!;
const KEY = process.env.GOV_API_KEY!;
const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
const dep = loadDeployment(BC, 'localhost');
const verifier = LandRegistryVerifier__factory.connect(dep.contracts.LandRegistryVerifier, provider);
const now = () => BigInt(Math.floor(Date.now() / 1000));
const read = (d: string, f: string) => JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
const save = (d: string, n: string, v: unknown) => { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, `${n}.json`), JSON.stringify(v, null, 1)); };
const call = async (method: string, url: string, body?: unknown, key?: string) => {
  const r = await fetch(API + url, { method, headers: { 'content-type': 'application/json', ...(key ? { 'x-gov-api-key': key } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json() };
};

async function owner(bundle: string, circuit: 'ownership' | 'mortgage', ts: bigint) {
  const receipt = read(bundle, 'receipt.json');
  const p = (await call('GET', `/proof/${receipt.propertyId}`)).body;
  const proof = { leaf: BigInt(p.leaf), siblings: p.siblings.map(BigInt), pathIndices: p.pathIndices, root: BigInt(p.merkleRoot) };
  const base = { record: receiptToLURRecord(receipt.record), ownerSecret: BigInt(read(bundle, 'secret.json').ownerSecret), proof, currentTimestamp: ts };
  const input = circuit === 'ownership' ? buildOwnershipInput(base) : buildMortgageInput({ ...base, minRequiredRemainingTerm: 157680000n });
  const { wasmPath, zkeyPath } = getCircuitPaths(circuit, BC);
  const g = await generateGroth16Proof(input, wasmPath, zkeyPath, circuit);
  return { circuitType: circuit, proof: g.proof, publicSignals: g.publicSignals };
}
const attest = async (id: string) => { const a = (await call('GET', `/proof/${id}/attestation`)).body; return { expiresAt: a.expiresAt, signature: a.signature }; };

async function transfer(bundle: string, ts: bigint) {
  const receipt = read(bundle, 'receipt.json');
  const pv = (await call('POST', '/transfers/preview', { propertyId: receipt.propertyId }, KEY)).body;
  const oldRecord = receiptToLURRecord(receipt.record);
  const input = buildTransferInput({
    oldRecord, newRecord: { ...oldRecord, ownerCommitment: BigInt(pv.newOwnerCommitment) },
    oldOwnerSecret: BigInt(read(bundle, 'secret.json').ownerSecret), newOwnerSecret: BigInt(pv.newOwnerSecret),
    oldProof: { leaf: 0n, siblings: pv.oldSiblings.map(BigInt), pathIndices: pv.oldPathIndices, root: BigInt(pv.oldMerkleRoot) },
    newProof: { leaf: 0n, siblings: pv.newSiblings.map(BigInt), pathIndices: pv.newPathIndices, root: BigInt(pv.newMerkleRoot) },
    currentTimestamp: ts, minRequiredRemainingTerm: 0n,
  });
  const { wasmPath, zkeyPath } = getCircuitPaths('transfer', BC);
  const g = await generateGroth16Proof(input, wasmPath, zkeyPath, 'transfer');
  return { circuitType: 'transfer', proof: g.proof, publicSignals: g.publicSignals };
}

/** Signs a staple with any key, as a thief or an impostor would. */
async function signStaple(pk: string, pkg: any, expiresAt: bigint) {
  const t = statusAttestationTypedData(dep.chainId, dep.contracts.LandRegistryVerifier, attestationMessageFromSignals(pkg.circuitType, pkg.publicSignals, expiresAt));
  return { expiresAt: expiresAt.toString(), signature: await new ethers.Wallet(pk).signTypedData(t.domain, t.types, t.message) };
}
const bump = (pkg: any, i: number) => ({ ...pkg, publicSignals: pkg.publicSignals.map((s: string, k: number) => (k === i ? (BigInt(s) + 1n).toString() : s)) });

async function prepare(bundle: string, out: string) {
  const id = read(bundle, 'receipt.json').propertyId;
  const t = now();
  save(out, 'old-fresh', { ...(await owner(bundle, 'ownership', t)), attestation: await attest(id) });
  save(out, 'old-stale', { ...(await owner(bundle, 'ownership', t - 3600n)), attestation: await attest(id) });
}

async function build(bundle: string, transferBundle: string, out: string) {
  const oldDir = path.join(out, '..', 'old');
  const id = read(bundle, 'receipt.json').propertyId;
  const otherId = read(transferBundle, 'receipt.json').propertyId;
  const t = now();
  const good = { ...(await owner(bundle, 'ownership', t)), attestation: await attest(id) };
  const goodM = { ...(await owner(bundle, 'mortgage', t)), attestation: await attest(id) };
  const stale = { ...(await owner(bundle, 'ownership', t - 3600n)), attestation: await attest(id) };
  const future = { ...(await owner(bundle, 'ownership', t + 3600n)), attestation: await attest(id) };
  const tr = await transfer(transferBundle, t);
  const trStale = await transfer(transferBundle, t - 3600n);
  const none = ({ attestation, ...p }: any) => p;
  const stranger = ethers.Wallet.createRandom().privateKey;
  const attester = process.env.ATTESTER_PRIVATE_KEY!;
  const C: [string, unknown][] = [
    ['01-genuine-ownership', good],
    ['02-genuine-cleantitle', goodM],
    ['03-genuine-transfer', tr],
    ['10-stale-time', stale],
    ['11-future-time', future],
    ['12-old-root', read(oldDir, 'old-fresh.json')],
    ['13-bad-proof-edited-plot', bump(good, 1)],
    ['14-no-attestation', none(good)],
    ['15-no-attestation-cleantitle', none(goodM)],
    ['16-attestation-of-another-plot', { ...good, attestation: await attest(otherId) }],
    ['17-attestation-by-a-stranger', { ...good, attestation: await signStaple(stranger, good, now() + 500n) }],
    ['18-attestation-expired', { ...good, attestation: await signStaple(attester, good, now() - 5n) }],
    ['19-attestation-too-long', { ...good, attestation: await signStaple(attester, good, now() + 86400n) }],
    ['20-attestation-malformed', { ...good, attestation: { expiresAt: good.attestation.expiresAt, signature: '0x1234' } }],
    ['21-transfer-stale-time', trStale],
    ['30-two:stale+old-root', read(oldDir, 'old-stale.json')],
    ['31-two:stale+bad-proof', bump(stale, 1)],
    ['32-two:old-root+bad-proof', bump(read(oldDir, 'old-fresh.json'), 1)],
    ['33-two:stale+no-attestation', none(stale)],
    ['34-two:old-root+no-attestation', none(read(oldDir, 'old-fresh.json'))],
    ['35-two:bad-proof+no-attestation', none(bump(good, 1))],
    ['36-two:expired+stranger', { ...good, attestation: await signStaple(stranger, good, now() - 5n) }],
    ['37-two:stale+attestation-expired', { ...stale, attestation: await signStaple(attester, stale, now() - 3000n) }],
  ];
  for (const [name, v] of C) save(out, name.replace(/[:+]/g, '_'), v);
}

async function check(dir: string, csv: string) {
  const rows = ['case,api_off_chain,api_http,contract,same_name'];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const b = read(dir, f);
    const a = await call('POST', '/proof/verify', { ...b, onChain: false });
    const off = a.status === 200 ? 'accepted' : a.body.reason ?? a.body.message;
    const { a: pa, b: pb, c: pc } = toSolidityCalldata(b.proof);
    const sig = b.publicSignals.map(BigInt);
    let on: string;
    try {
      if (b.circuitType === 'transfer') await verifier.verifyTransfer.staticCall(pa, pb, pc, sig);
      else await verifier[b.circuitType === 'ownership' ? 'verifyOwnership' : 'verifyMortgage'].staticCall(pa, pb, pc, sig, BigInt(b.attestation?.expiresAt ?? 0), b.attestation?.signature ?? '0x');
      on = 'accepted';
    } catch (e: any) { on = e.data ? verifier.interface.parseError(e.data)?.name ?? 'unknown' : String(e); }
    rows.push([f.replace('.json', ''), off, a.status, on, off === on ? 'same' : 'DIFFERENT'].join(','));
    console.log(rows[rows.length - 1]);
  }
  if (csv) fs.writeFileSync(csv, rows.join('\n') + '\n');
}

const ask = async (b: any) => {
  const { a: pa, b: pb, c: pc } = toSolidityCalldata(b.proof);
  try { await verifier.verifyOwnership.staticCall(pa, pb, pc, b.publicSignals.map(BigInt), BigInt(b.attestation.expiresAt), b.attestation.signature); return 'accepted'; }
  catch (e: any) { return verifier.interface.parseError(e.data)?.name; }
};
/** One block every 12 s, as on Sepolia. A fresh attestation is tried on the contract every second until it is accepted. */
async function race(bundle: string, rounds: number) {
  const id = read(bundle, 'receipt.json').propertyId;
  console.log('attestation signed at (expiresAt-600),latest block time then,block older by (s),first answer of the contract,API at the same moment,accepted after (s)');
  for (let i = 0; i < rounds; i++) {
    await new Promise((r) => setTimeout(r, 3700));
    const g = await owner(bundle, 'ownership', now());
    const b = { ...g, attestation: await attest(id) };
    const t0 = Date.now();
    const block = (await provider.getBlock('latest')).timestamp;
    const first = await ask(b);
    const a = await call('POST', '/proof/verify', { ...b, onChain: false });
    let last = first;
    while (last !== 'accepted') { await new Promise((r) => setTimeout(r, 500)); last = await ask(b); if (last !== 'accepted' && last !== first) console.log('  then', last); }
    const signed = Number(b.attestation.expiresAt) - 600;
    console.log([signed, block, signed - block, first, a.status === 200 ? 'accepted' : a.body.reason, first === 'accepted' ? 0 : ((Date.now() - t0) / 1000).toFixed(1)].join(','));
  }
}
/** Writes one proof with an attestation fetched right now (used with the chain standing still). */
async function one(bundle: string, out: string, name: string) {
  const g = await owner(bundle, 'ownership', now());
  save(out, name, { ...g, attestation: await attest(read(bundle, 'receipt.json').propertyId) });
}

/** A holder at the counter: preview, prove, submit, approve. No round. Writes the transfer proof to <out>. */
async function counter(bundle: string, out: string) {
  const receipt = read(bundle, 'receipt.json');
  const pv = (await call('POST', '/transfers/preview', { propertyId: receipt.propertyId }, KEY)).body;
  if (!pv.newOwnerSecret) return console.log('preview refused:', JSON.stringify(pv));
  const oldRecord = receiptToLURRecord(receipt.record);
  const input = buildTransferInput({
    oldRecord, newRecord: { ...oldRecord, ownerCommitment: BigInt(pv.newOwnerCommitment) },
    oldOwnerSecret: BigInt(read(bundle, 'secret.json').ownerSecret), newOwnerSecret: BigInt(pv.newOwnerSecret),
    oldProof: { leaf: 0n, siblings: pv.oldSiblings.map(BigInt), pathIndices: pv.oldPathIndices, root: BigInt(pv.oldMerkleRoot) },
    newProof: { leaf: 0n, siblings: pv.newSiblings.map(BigInt), pathIndices: pv.newPathIndices, root: BigInt(pv.newMerkleRoot) },
    currentTimestamp: now(), minRequiredRemainingTerm: 0n,
  });
  const { wasmPath, zkeyPath } = getCircuitPaths('transfer', BC);
  const g = await generateGroth16Proof(input, wasmPath, zkeyPath, 'transfer');
  save(out, 'transfer', { circuitType: 'transfer', proof: g.proof, publicSignals: g.publicSignals });
  const s = await call('POST', '/transfers', { propertyId: receipt.propertyId, newOwnerCommitment: pv.newOwnerCommitment, newOwnerSecret: pv.newOwnerSecret, proof: g.proof, publicSignals: g.publicSignals }, KEY);
  console.log('submit', s.status, s.body.status ?? JSON.stringify(s.body));
  const ap = await call('POST', `/transfers/${s.body.id}/approve`, {}, KEY);
  console.log('approve', ap.status, ap.body.status, '| root this transfer alone would give (proof signal newMerkleRoot):', pv.newMerkleRoot);
}
/** The intruder's copy of a plot's bundle: every field from the database, a commitment of the intruder's own. */
async function forge(bundle: string, out: string) {
  const { hashRecord, poseidonHash } = S('merkleTree');
  const receipt = read(bundle, 'receipt.json');
  const secret = BigInt('0x' + require('crypto').randomBytes(31).toString('hex'));
  receipt.record.ownerCommitment = (await poseidonHash([secret])).toString();
  receipt.leaf = (await hashRecord(receiptToLURRecord(receipt.record))).toString();
  save(out, 'receipt', receipt); save(out, 'secret', { ...read(bundle, 'secret.json'), ownerSecret: secret.toString() });
  console.log(receipt.record.ownerCommitment + ' ' + receipt.leaf);
}
/** A staple signed with the attester key although the registry refuses one (key theft). */
async function theft(bundle: string, out: string, name: string) {
  const g = await owner(bundle, 'ownership', now());
  save(out, name, { ...g, attestation: await signStaple(process.env.ATTESTER_PRIVATE_KEY!, g, now() + 590n) });
}
/** An impostor's register: own record of the plot, own tree, own attester key. */
async function impostor(bundle: string, out: string, name: string) {
  const { buildTree, generateMerkleProof } = S('merkleTree');
  const rec = receiptToLURRecord(read(bundle, 'receipt.json').record);
  const tree = await buildTree([rec]);
  const proof = await generateMerkleProof(tree, rec);
  const input = buildOwnershipInput({ record: rec, ownerSecret: BigInt(read(bundle, 'secret.json').ownerSecret), proof, currentTimestamp: now() });
  const { wasmPath, zkeyPath } = getCircuitPaths('ownership', BC);
  const g = await generateGroth16Proof(input, wasmPath, zkeyPath, 'ownership');
  const pkg = { circuitType: 'ownership', proof: g.proof, publicSignals: g.publicSignals };
  save(out, name, { ...pkg, attestation: await signStaple(ethers.Wallet.createRandom().privateKey, pkg, now() + 590n) });
}
/** A wallet thief helps the holder of a mortgaged plot: a one-plot tree that says FREE. Prints its root, then (2nd call) proves clean title with the registry's own attestation. */
async function falseTree(bundle: string, out: string, name: string) {
  const { buildTree, generateMerkleProof, getMerkleRoot } = S('merkleTree');
  const { EncumbranceStatus } = S('types');
  const receipt = read(bundle, 'receipt.json');
  const rec = { ...receiptToLURRecord(receipt.record), encumbranceStatus: EncumbranceStatus.FREE };
  const tree = await buildTree([rec]);
  if (!name) return console.log((await getMerkleRoot(tree)).toString());
  const input = buildMortgageInput({ record: rec, ownerSecret: BigInt(read(bundle, 'secret.json').ownerSecret), proof: await generateMerkleProof(tree, rec), currentTimestamp: now(), minRequiredRemainingTerm: 157680000n });
  const { wasmPath, zkeyPath } = getCircuitPaths('mortgage', BC);
  const g = await generateGroth16Proof(input, wasmPath, zkeyPath, 'mortgage');
  save(out, name, { circuitType: 'mortgage', proof: g.proof, publicSignals: g.publicSignals, attestation: await attest(receipt.propertyId) });
}
/** Is the public leaf a check on a guess? The printed fields are known from a copy of the paper; the status is guessed. */
async function guess(bundle: string) {
  const { hashRecord } = S('merkleTree');
  const { EncumbranceStatus } = S('types');
  const receipt = read(bundle, 'receipt.json');
  const id = receipt.propertyId;
  const leaf = (await call('GET', `/records/${id}`)).body.leaf;
  const rec = receiptToLURRecord(receipt.record);
  for (const [k, v] of Object.entries(EncumbranceStatus).filter(([, v]) => typeof v === 'number')) console.log(`plot ${id}, guess ${k}: leaf ${(await hashRecord({ ...rec, encumbranceStatus: v })).toString() === leaf ? 'MATCHES the public leaf' : 'differs'}`);
}

/** EC6: names every public signal of a real proof and searches the whole file for each value it must not contain. */
function disclose(file: string, bundle: string, label: string) {
  const { describePublicSignals, PUBLIC_SIGNAL_ORDER } = S('circuitInputs');
  const raw = fs.readFileSync(file, 'utf8'); const b = JSON.parse(raw);
  const receipt = read(bundle, 'receipt.json'); const rec = receiptToLURRecord(receipt.record);
  const secret = BigInt(read(bundle, 'secret.json').ownerSecret);
  console.log(`\n== ${label}: ${b.circuitType}`);
  console.log('keys of the file:', Object.keys(b).join(', '), '| attestation:', b.attestation ? Object.keys(b.attestation).join(', ') : 'none');
  for (const [k, v] of Object.entries(describePublicSignals(b.circuitType, b.publicSignals))) console.log(`  ${k} = ${v}`);
  const hidden: Record<string, bigint> = { useType: BigInt(rec.useType), validityPeriod: rec.validityPeriod, encumbranceStatus: BigInt(rec.encumbranceStatus), tenureType: BigInt(rec.tenureType), offchainHash: rec.offchainHash, ownerSecret: secret, leaf: BigInt(receipt.leaf) };
  for (const [k, v] of Object.entries(hidden)) {
    const named = PUBLIC_SIGNAL_ORDER[b.circuitType].includes(k);
    // Codes such as 0 or 2 occur in any file, so only their names can be checked.
    const found = v > 100n ? raw.includes(v.toString()) || raw.toLowerCase().includes(v.toString(16)) : 'small code, checked by name only';
    console.log(`  hidden ${k.padEnd(18)} a public signal: ${named}   value in the file: ${found}`);
  }
  const printed = Object.entries(receipt.record).filter(([, v]) => typeof v === 'string' && (v as string).length > 5 && !['propertyId', 'ownerCommitment'].includes(v as string));
  console.log('  printed fields found in the file:', printed.filter(([k, v]) => k !== 'ownerCommitment' && raw.includes(v as string)).map(([k]) => k).join(', ') || 'none');
}

const [mode, ...a] = process.argv.slice(2);
(mode === 'counter' ? counter(a[0], a[1]) : mode === 'forge' ? forge(a[0], a[1]) : mode === 'theft' ? theft(a[0], a[1], a[2]) : mode === 'impostor' ? impostor(a[0], a[1], a[2]) : mode === 'falsetree' ? falseTree(a[0], a[1], a[2]) : mode === 'guess' ? guess(a[0]) : mode === 'disclose' ? Promise.resolve(disclose(a[0], a[1], a[2])) : mode === 'prepare' ? prepare(a[0], a[1]) : mode === 'build' ? build(a[0], a[1], a[2]) : mode === 'race' ? race(a[0], Number(a[1])) : mode === 'one' ? one(a[0], a[1], a[2]) : check(a[0], a[1]))
  .then(() => process.exit(0)).catch((e: unknown) => { console.error(e); process.exit(1); });
