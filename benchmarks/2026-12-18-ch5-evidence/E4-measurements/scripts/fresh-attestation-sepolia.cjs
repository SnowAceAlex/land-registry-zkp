// A genuine proof whose attestation was signed seconds ago: what did LandRegistryVerifier answer at
// each Sepolia block around the signing time? eth_call only, no transaction.
//   node fresh-attestation-sepolia.cjs <LandRegistryVerifier> <proof.json>...
const fs = require('fs');
const path = require('path');
const E2 = path.join(__dirname, '../../E2-sepolia/scripts');
const { ethers } = require(path.join(E2, 'lib'));
const { verifyAtBlock } = require(path.join(E2, 'verify-proof-at-block.js'));
(async () => {
  const [verifier, ...files] = process.argv.slice(2);
  const provider = new ethers.JsonRpcProvider('https://sepolia.gateway.tenderly.co', undefined, { batchMaxCount: 1 });
  console.log('proof,block,block_time_minus_signing_time_s,answer');
  for (const file of files) {
    const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
    const signedAt = Number(pkg.attestation.expiresAt) - 600;
    const head = await provider.getBlock('latest');
    let n = head.number - Math.ceil((head.timestamp - signedAt) / 12);
    while ((await provider.getBlock(n)).timestamp > signedAt) n--;
    while ((await provider.getBlock(n + 1)).timestamp <= signedAt) n++;
    for (let b = n - 1; b <= n + 3; b++) {
      const r = await verifyAtBlock(provider, verifier, pkg, b);
      console.log([pkg.circuitType, b, r.blockTime - signedAt, r.result].join(','));
    }
  }
  process.exit(0);
})().catch((e) => { console.error(String(e.shortMessage ?? e.message).slice(0, 300)); process.exit(1); });
