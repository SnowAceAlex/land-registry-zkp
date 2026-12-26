#!/usr/bin/env bash
# Revoked plot, double revocation, wallet without the role, stolen publishing wallet, stolen attester key, impostor registry.
cd "$(dirname "$0")/../../../.." || exit 1
. benchmarks/2026-12-18-ch5-evidence/E3-attacks/scripts/lib.sh
op() { node $E3/scripts/chain-ops.js "$@"; }
# The overview serves a cached chain root (fresh 10 s, then stale-while-refresh), so ask twice, 12 s apart.
alerts() { api $B/government/operations/overview > /dev/null; sleep 12; api $B/government/operations/overview > /dev/null; sleep 2; echo "overview -> $(api $B/government/operations/overview | node -e "let s='';process.stdin.on('data',c=>s+=c).on('end',()=>{const j=JSON.parse(s);console.log('inSync',j.registry.inSync,'| alerts',JSON.stringify(j.alerts.filter(a=>!a.code.startsWith('Archive'))))})")"; }
ask() { echo "$2 | API: $(verify_api $W/t/$1.json false | sed -E 's/"(message|details|checks|disclosed)":.*( HTTP)/...\2/') | API onChain: $(verify_api $W/t/$1.json true | sed -E 's/"(message|details|checks|disclosed)":.*( HTTP)/...\2/') | contract: $(verify_chain $W/t/$1.json)"; pages verify "$(win $W/t/$1.json)" | head -1 | sed 's/^/    page: /'; }
A0=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266

part_revoked() {
  log "plot 230, revoked in round 8"; op isRevoked 230 206
  echo "GET /proof/230 -> $(curl -s -w ' HTTP %{http_code}' $B/proof/230)"; echo "attestation -> $(curl -s -w ' HTTP %{http_code}' $B/proof/230/attestation)"
  echo "second revocation through the API -> $(api -w ' HTTP %{http_code}' -X POST -d '{"propertyId":"230","reasonCode":5,"detailText":"E3 again"}' $B/government/revocations)"
  echo "second revocation sent to the contract by the authority:"; op publish-revoking 0 777 230
  log "wallet without the role (Hardhat account #5)"; op publish 5 777; op publish-revoking 5 777 206; chain_state
}
part_wallet() {
  local good; good=$(sqlv "select root from merkle_roots order by version desc limit 1")
  cases one "$(win $W/r1/226)" "$(win $W/t)" w0; ask w0 "226 before the theft"
  log "a thief of the publishing wallet (account #0) publishes a root of his own and revokes plot 224 in the same call"
  op publish-revoking 0 777777 224; chain_state; alerts
  cases one "$(win $W/r1/226)" "$(win $W/t)" w1; ask w1 "genuine proof for 226"
  log "the admin removes the role and registers a new authority (account #2); the thief tries again"
  op role AUTHORITY revoke $A0; alerts; op publish 0 888888; op register 2; op publish 2 "$good"; alerts
  cases one "$(win $W/r1/226)" "$(win $W/t)" w2; ask w2 "genuine proof for 226 after the repair"
  op isRevoked 224; echo "database status of 224: $(sqlv "select status from properties where \"propertyId\"='224'")"
  cases one "$(win $W/r1/224)" "$(win $W/t)" w3; ask w3 "genuine proof for 224, revoked only by the thief"
  log "put back for the next parts: account #0 gets the role again"; op role AUTHORITY grant $A0; alerts
}
part_walletproof() {
  local good root; good=$(sqlv "select root from merkle_roots order by version desc limit 1")
  echo "202 in the register: $(sqlv "select \"encumbranceStatus\" from properties where \"propertyId\"='202'")"
  root=$(cases falsetree "$(win $W/r1/202)" "$(win $W/t)"); log "the wallet thief publishes a tree in which plot 202 is FREE, for its real holder"
  op publish 0 "$root"; sleep 12; curl -s $B/proof/202/attestation > /dev/null; sleep 3
  cases falsetree "$(win $W/r1/202)" "$(win $W/t)" f1; ask f1 "clean-title proof for mortgaged plot 202, attestation issued by the registry itself"
  log "repair"; op publish 0 "$good"; alerts; ask f1 "the same proof after the repair"
}
part_attester() {
  log "plot 222: a transfer is approved and waits for its round; a thief holds the attester key"
  cases counter "$(win $W/r1/222)" "$(win $W/t)"
  echo "the registry's own answer -> $(curl -s -w ' HTTP %{http_code}' $B/proof/222/attestation)"
  cases theft "$(win $W/r1/222)" "$(win $W/t)" k1; ask k1 "seller's proof with an attestation signed by the thief"
  log "the admin removes the attester role"; op role ATTESTER revoke 1; ask k1 "the same proof"
  cases one "$(win $W/r1/226)" "$(win $W/t)" k2; ask k2 "every genuine proof until a new key is registered (226)"; alerts
  op role ATTESTER grant 1; log "the round of 222 is published"; draft_round k | cut -c1-120; sign_round k; confirm_round k | cut -c1-160
  cases theft "$(win $W/r1/226)" "$(win $W/t)" k3; ask k1 "seller's proof after the round, same file"
}
part_impostor() {
  log "an impostor registry: own tree for plot 226, own attester key"
  cases impostor "$(win $W/r1/226)" "$(win $W/t)" i1; ask i1 "proof from the impostor's tree"
  echo "receipt of the true owner of 206 after the intruder's round (part D):"; pnpm --filter blockchain run receipt:verify "$(win $W/r1/206/receipt.json)" 2>&1 | grep -E "OK|FAIL|WARN|SKIP|passed|failed|superseded" | cut -c1-200
  echo "receipt of 226 with one field edited (area + 100):"
  node -e "const f=require('fs'),r=JSON.parse(f.readFileSync(process.argv[1]));r.record.area+=100;f.writeFileSync(process.argv[2],JSON.stringify(r))" "$(win $W/r1/226/receipt.json)" "$(win $W/t/tampered-receipt.json)"
  pnpm --filter blockchain run receipt:verify "$(win $W/t/tampered-receipt.json)" 2>&1 | grep -E "OK|FAIL|WARN|SKIP|passed|failed|superseded" | cut -c1-200
}
for p in "$@"; do "part_$p"; done
