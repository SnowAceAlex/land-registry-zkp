// Does a receipt issued under an earlier root still prove, against the chain alone, what the register said then? Read only.
// To run: copy to blockchain/scripts/tools/, change '../../blockchain/shared' to '../../shared' and '../../blockchain/scripts/lib' to
// '../lib', then from blockchain/: npx ts-node scripts/tools/old-receipt-check.ts <receipt.json>. Output: old-receipt-check.txt.
import * as fs from 'fs';
import { ethers } from 'ethers';
import { hashRecord, verifyMerkleProof } from '../../blockchain/shared/merkleTree';
import { receiptToLURRecord } from '../../blockchain/shared/receipt';
import { loadDeployment } from '../../blockchain/shared/deployments';
import { BLOCKCHAIN_DIR } from '../../blockchain/scripts/lib/paths';
(async () => {
  const r = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const reg = loadDeployment(BLOCKCHAIN_DIR, 'sepolia').contracts.RootRegistry;
  const p = new ethers.JsonRpcProvider('https://ethereum-sepolia-rpc.publicnode.com', 11155111, { staticNetwork: true });
  const c = new ethers.Contract(reg, ['function rootHistory(uint256) view returns (bytes32)', 'function latestRoot() view returns (bytes32)', 'function rootVersion() view returns (uint256)'], p);
  const v = r.rootVersion, root = BigInt(r.merkleRoot);
  console.log(`plot ${r.propertyId}, receipt of round ${v}; registry ${reg}, now at round ${await c.rootVersion()}`);
  const m = { leaf: BigInt(r.leaf), siblings: r.merkleProof.siblings.map((x: string) => BigInt(x)), pathIndices: r.merkleProof.pathIndices, root };
  console.log('record hashes to the leaf of the receipt:', (await hashRecord(receiptToLURRecord(r.record))) === m.leaf);
  console.log('leaf leads to the root of the receipt:', await verifyMerkleProof(m, root));
  const edited = { ...r.record, area: r.record.area + 100 };
  console.log('same receipt with the area changed by 100 m2 still matches:', (await hashRecord(receiptToLURRecord(edited))) === m.leaf);
  console.log('root of the receipt = rootHistory of that round:', BigInt(await c.rootHistory(v)) === root, '| = latestRoot:', BigInt(await c.latestRoot()) === root);
  process.exit(0);
})().catch((e) => { console.error((e.stack || e.message).slice(0, 600)); process.exit(1); });
