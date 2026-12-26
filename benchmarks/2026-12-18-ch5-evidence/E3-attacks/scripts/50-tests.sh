#!/usr/bin/env bash
# Runs, one by one, the automated tests that an attack case rests on.
cd "$(dirname "$0")/../../../.." || exit 1
H() { echo "=== hardhat: $1 -- \"$2\""; pnpm --filter blockchain exec hardhat test "$1" --grep "$2" 2>&1 | grep -vE '^\s*$|^>|Warning|·|\|' ; }
J() { echo "=== jest: $1 -- \"$2\""; pnpm --filter backend exec jest "$1" -t "$2" --verbose 2>&1 | grep -E '✓|✕|^Tests:|●'; }
V() { echo "=== vitest: $1 -- \"$2\""; pnpm --filter frontend exec vitest run "$1" -t "$2" --reporter=verbose 2>&1 | grep -E '✓|×|Tests '; }
H test/contracts/RootRegistry.test.ts "rejects callers without STATE_AUTHORITY_ROLE"
H test/contracts/RootRegistry.test.ts "revokeRole removes the role but keeps the anchor"
H test/contracts/RootRegistry.revocation.test.ts "rejects a caller without STATE_AUTHORITY_ROLE"
H test/contracts/RootRegistry.revocation.test.ts "rejects revoking the same property twice"
H test/contracts/RootRegistry.revocation.test.ts "rejects a duplicate propertyId inside one call"
J src/government/changeset.service.spec.ts "confirm aborts before writing anything if the reprojected root no longer matches"
H test/contracts/LandRegistryVerifier.mock.test.ts "rejects a signer without ATTESTER_ROLE"
H test/contracts/LandRegistryVerifier.mock.test.ts "rejects once the attester's role is revoked"
H test/contracts/LandRegistryVerifier.mock.test.ts "the earlier rules still win over the attestation"
H test/contracts/LandRegistryVerifier.mock.test.ts "accepts drift of exactly"
J src/common/office-scope.spec.ts "rejects a branch on another area with OutsideOfficeArea"
J src/common/central-only.guard.spec.ts "rejects a branch actor with CentralScopeRequired"
J src/common/api-key.guard.spec.ts "rejects an unknown key with 401"
J src/proof/attestation.service.spec.ts "refuses with 409 ProcedureOpen"
J src/proof/attestation.service.spec.ts "rejects a missing or malformed attestation as InvalidAttestation"
J src/proof/proof.service.spec.ts "410s a revoked property"
R=src/features/resident
V $R/verify/lib/issuer-chain.test.ts "look-alike root with the same name"
V $R/verify/lib/issuer-chain.test.ts "another root issued, however real"
V $R/verify/lib/issuer-chain.test.ts "fails a self-signed certificate"
V $R/verify/lib/trust-summary.test.ts "is unknown, not accept, when the chain could not be reached"
V $R/verify/lib/proof-pipeline.test.ts "blocks rather than rejecting when the chain cannot be reached"
V $R/verify/lib/proof-pipeline.test.ts "skips past an unavailable check instead of stopping on it"
V $R/proof/lib/proof-stage.test.ts "stops when the registry refuses the attestation"
V src/lib/status-attestation.test.ts "calls a missing attestation invalid"
