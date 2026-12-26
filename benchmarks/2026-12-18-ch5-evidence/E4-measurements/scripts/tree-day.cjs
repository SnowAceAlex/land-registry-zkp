// EC9: the time one working day spends on the stored tree, measured on the compiled back end.
// Wraps the real methods of NodeStoreService, then runs createDraft -> publish -> confirm on a
// queued day (bench:month with STOP_BEFORE_DRAFT_DAY). Local chain only; run it on a clone.
//   DATABASE_URL=<clone> CHAIN_NETWORK=localhost REVOCATION_CAP=989 OUT=<file.json> node tree-day.cjs
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createRequire } = require('module');

const ROOT = path.resolve(__dirname, '../../../..');
const BACKEND = path.join(ROOT, 'web-app/backend');
const DIST = path.join(BACKEND, 'dist/web-app/backend/src');
const need = createRequire(path.join(BACKEND, 'package.json'));

if (!/land_registry_ch5_/.test(process.env.DATABASE_URL ?? '')) {
  throw new Error('DATABASE_URL must point at a land_registry_ch5_* clone');
}
if ((process.env.CHAIN_NETWORK ?? 'localhost') !== 'localhost') throw new Error('local chain only');

const dotenv = need('dotenv');
dotenv.config({ path: path.join(BACKEND, '.env'), quiet: true });
dotenv.config({ path: path.join(ROOT, '.env'), quiet: true });
process.chdir(BACKEND);

require(path.join(DIST, 'register-workspace-aliases'));
const { NestFactory } = need('@nestjs/core');
const { AppModule } = require(path.join(DIST, 'app.module'));
const { ChangeSetService } = require(path.join(DIST, 'government/changeset.service'));
const { PrismaService } = require(path.join(DIST, 'prisma/prisma.service'));

const { ethers } = need('ethers');
const ABI = [
  'function publishRoot(bytes32)',
  'function latestRoot() view returns (bytes32)',
  'function rootVersion() view returns (uint256)',
];

const now = () => process.hrtime.bigint();
const since = (start) => Number(now() - start) / 1e6;
let calls = {};

function timeMethod(obj, name, label) {
  const original = obj[name].bind(obj);
  obj[name] = (...args) => {
    const start = now();
    const add = () => (calls[label] ??= []).push(since(start));
    const out = original(...args);
    if (out && typeof out.then === 'function') return out.finally(add);
    add();
    return out;
  };
}
const sum = (label) => (calls[label] ?? []).reduce((a, b) => a + b, 0);

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const prisma = app.get(PrismaService);
  const changesets = app.get(ChangeSetService);
  const nodes = changesets.nodes;

  const deployment = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'blockchain/deployments/localhost.json'), 'utf8'),
  );
  const provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545');
  const signer = await provider.getSigner(deployment.authority.address);
  const registry = new ethers.Contract(deployment.contracts.RootRegistry, ABI, signer);
  // Each clone starts from the same queued state, so the chain must start from it too.
  const snapshot = await provider.send('evm_snapshot', []);

  const hq = await prisma.landOffice.findUniqueOrThrow({ where: { code: 'HQ' } });
  const actor = {
    officeId: hq.id, officeCode: hq.code, officeName: hq.name, officeKind: hq.kind,
    scope: 'CENTRAL', credentialId: null,
  };

  let overlay;
  const project = nodes.projectRoot.bind(nodes);
  nodes.projectRoot = async (updates) => (overlay = await project(updates));
  timeMethod(changesets, 'leafUpdatesFor', 'leafUpdates');
  timeMethod(nodes, 'prefetchReader', 'prefetch');
  timeMethod(nodes, 'projectRoot', 'projectRoot');
  timeMethod(nodes, 'proofInOverlay', 'proofInOverlay');
  timeMethod(nodes, 'applyStatements', 'buildStatements');
  timeMethod(changesets.roundArchives, 'build', 'archives');
  timeMethod(prisma, '$transaction', 'transaction');

  try {
    calls = {};
    let start = now();
    const draft = await changesets.createDraft(actor);
    const draftMs = since(start);
    const inDraft = {
      leafUpdates: sum('leafUpdates'), projectRoot: sum('projectRoot'), prefetch: sum('prefetch'),
    };

    const bytes = ethers.zeroPadValue(ethers.toBeHex(BigInt(draft.newRoot)), 32);
    // publishRoot without the list: the local gas rules stop at 641 revocations, and confirm()
    // reads only latestRoot, so the work on the tree is the same.
    await (await registry.publishRoot(bytes)).wait();

    calls = {};
    start = now();
    const result = await changesets.confirm(draft.id, undefined, actor);
    const confirmMs = since(start);
    const inConfirm = {
      leafUpdates: sum('leafUpdates'), projectRoot: sum('projectRoot'),
      paths: sum('proofInOverlay'), pathCount: calls.proofInOverlay?.length ?? 0,
      buildStatements: sum('buildStatements'), archives: sum('archives'),
      transaction: sum('transaction'),
    };

    // The node writes alone: the same statements again. Upserts of equal rows and deletes of
    // absent ones, so the table ends as confirm() left it.
    start = now();
    await prisma.$transaction(nodes.applyStatements(overlay));
    const nodeWriteMs = since(start);

    const treeNoWrite =
      inDraft.projectRoot + inConfirm.projectRoot + inConfirm.paths + inConfirm.buildStatements;
    const leafHash = inDraft.leafUpdates + inConfirm.leafUpdates;
    const report = {
      kind: 'tree-day', at: new Date().toISOString(),
      issuedInTree: await prisma.property.count({ where: { status: 'ISSUED' } }),
      items: {
        issuances: draft.issuanceRequestIds.length, transfers: draft.transferIds.length,
        revocations: draft.revocationIds.length, deferredRevocations: draft.deferredRevocations,
      },
      nodes: { touched: overlay.touched.size, removed: overlay.removed.length },
      draftMs, inDraft, confirmMs, inConfirm, nodeWriteMs,
      treeMs: {
        withoutWrites: treeNoWrite,
        withNodeWrites: treeNoWrite + nodeWriteMs,
        withWritesAndLeaves: treeNoWrite + nodeWriteMs + leafHash,
      },
      rootVersion: result.rootVersion,
      machine: {
        platform: process.platform, cpu: os.cpus()[0].model.trim(), threads: os.cpus().length,
        ramGb: Math.round(os.totalmem() / 2 ** 30), node: process.version,
      },
    };
    fs.writeFileSync(process.env.OUT, JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await provider.send('evm_revert', [snapshot]);
    await app.close();
  }
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
