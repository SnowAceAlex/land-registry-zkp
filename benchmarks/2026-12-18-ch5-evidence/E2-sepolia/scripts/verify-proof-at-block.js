// EC10: what does LandRegistryVerifier answer for a proof.json at a given block?
//
//   RPC_URL=... node verify-proof-at-block.js <proof.json> <LandRegistryVerifier> <block | latest>
//
// <proof.json> is the file of /resident/proof (or a body of proof:bodies): { circuitType?, proof, publicSignals, attestation? }.
// One eth_call, no transaction. An old block needs an endpoint that keeps old state.
// A proof without an attestation is sent with expiry 0 and an empty signature, as the verify page does.
const fs = require('fs');
const { req, ethers, abi, retry } = require('./lib');
req('ts-node').register({ transpileOnly: true, compilerOptions: { module: 'commonjs', target: 'es2020', esModuleInterop: true }, ignore: [/node_modules/] });
const { PUBLIC_SIGNAL_ORDER, circuitTypeForSignalCount } = req('./shared/circuitInputs.ts');
const { toSolidityCalldata } = req('./shared/solidityCalldata.ts');

async function verifyAtBlock(provider, verifier, pkg, block) {
  const type = circuitTypeForSignalCount(pkg.publicSignals.length);
  if (pkg.circuitType && pkg.circuitType !== type) throw new Error(`the file says ${pkg.circuitType} but carries ${pkg.publicSignals.length} public signals (${type})`);
  const iface = new ethers.Interface(abi('LandRegistryVerifier'));
  const fn = { ownership: 'verifyOwnership', mortgage: 'verifyMortgage', transfer: 'verifyTransfer' }[type];
  const { a, b, c } = toSolidityCalldata(pkg.proof);
  const args = [a, b, c, pkg.publicSignals];
  if (type !== 'transfer') args.push(BigInt(pkg.attestation?.expiresAt ?? 0), pkg.attestation?.signature ?? '0x');
  const head = await retry(() => provider.getBlock(block));
  const claimed = Number(pkg.publicSignals[PUBLIC_SIGNAL_ORDER[type].indexOf('currentTimestamp')]);
  const out = { function: fn, block: head.number, blockTime: head.timestamp, proofAgeSeconds: head.timestamp - claimed, attested: Boolean(pkg.attestation) };
  // A revert is an answer, so it must not be retried; only transport errors are.
  return retry(async () => {
    try {
      const raw = await provider.call({ to: verifier, data: iface.encodeFunctionData(fn, args), blockTag: head.number });
      return { ...out, result: iface.decodeFunctionResult(fn, raw)[0] === true ? 'valid' : 'false' };
    } catch (e) {
      if (!e.data) throw e;
      const err = iface.parseError(e.data);
      return { ...out, result: err ? err.name : `unknown revert ${e.data.slice(0, 10)}`, args: err ? Object.fromEntries(err.fragment.inputs.map((x, i) => [x.name, String(err.args[i])])) : undefined };
    }
  });
}
module.exports = { verifyAtBlock };

if (require.main === module) (async () => {
  const [file, verifier, block = 'latest'] = process.argv.slice(2);
  if (!file || !ethers.isAddress(verifier) || !/^(latest|\d+)$/.test(block)) { console.error('usage: RPC_URL=... node verify-proof-at-block.js <proof.json> <LandRegistryVerifier> <block|latest>'); process.exit(2); }
  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL ?? 'https://sepolia.gateway.tenderly.co', undefined, { batchMaxCount: 1 });
  console.log(JSON.stringify(await verifyAtBlock(provider, verifier, JSON.parse(fs.readFileSync(file, 'utf8')), block === 'latest' ? block : Number(block)), null, 1));
  process.exit(0);
})().catch((e) => { console.error(String(e.shortMessage ?? e.message).replaceAll(process.env.RPC_URL || '\0', '<RPC_URL>').slice(0, 400)); process.exit(1); });
