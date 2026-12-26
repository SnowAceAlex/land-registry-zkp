#!/usr/bin/env bash
# (2) An intruder edits the database directly. Parts A (one row), B (row edited after approval), C (draft root), D (row + tree).
cd "$(dirname "$0")/../../../.." || exit 1
. benchmarks/2026-12-18-ch5-evidence/E3-attacks/scripts/lib.sh
short() { sed -E 's/"siblings":\[[^]]*\]/"siblings":[...]/; s/"pathIndices":\[[^]]*\]/"pathIndices":[...]/; s/"(newOwnerSecret|ownerSecret)":"[^"]*"/"\1":"(hidden)"/g'; }
proof() { echo "GET /proof/$1 -> $(curl -s -w ' HTTP %{http_code}' $B/proof/$1 | short)"; }
alerts() { echo "overview -> $(api $B/government/operations/overview | node -e "let s='';process.stdin.on('data',c=>s+=c).on('end',()=>{const j=JSON.parse(s);console.log('inSync',j.registry.inSync,'| alerts',JSON.stringify(j.alerts.filter(a=>!a.code.startsWith('Archive'))))})")"; }
holder() { cases one "$(win "$1")" "$(win $W/t)" "$2" > "$W/t-$2.txt" 2>&1 && { echo "proof made | API: $(verify_api $W/t/$2.json false) | contract: $(verify_chain $W/t/$2.json)"; return; }; echo "no proof: $(grep -m1 -E 'Error|undefined' $W/t-$2.txt | cut -c1-160)"; }
mkdir -p $W/t
node_leaf() { sqlv "select hash from merkle_nodes where height=0 and index=$1"; }

part_a() {
  for edit in "225|area = area + 100|area = area - 100" "210|\"encumbranceStatus\" = 'FREE'|\"encumbranceStatus\" = 'LITIGATED'"; do
    IFS='|' read -r id set undo <<< "$edit"
    log "A: plot $id, SQL: set $set"; sql "update properties set $set where \"propertyId\"='$id'"
    proof $id; echo "holder of $id: $(holder $W/r1/$id a)"
    echo "preview of a transfer of $id -> $(api -w ' HTTP %{http_code}' -X POST -d "{\"propertyId\":\"$id\"}" $B/transfers/preview | short)"
    echo "holder of another plot (226): $(holder $W/r1/226 b)"; alerts
    sql "update properties set $undo where \"propertyId\"='$id'"; proof $id | cut -c1-90
  done
  read -r C L <<< "$(cases forge "$(win $W/r1/227)" "$(win $W/forged-227)")"
  local keep; keep=$(sqlv "select \"ownerCommitment\" from properties where \"propertyId\"='227'")
  log "A: plot 227, SQL: ownerCommitment = the intruder's"; sql "update properties set \"ownerCommitment\"='$C' where \"propertyId\"='227'"
  proof 227; echo "intruder with the matching secret: $(holder $W/forged-227 c)"; echo "attestation for 227 -> $(curl -s -w ' HTTP %{http_code}' $B/proof/227/attestation | cut -c1-200)"; alerts
  sql "update properties set \"ownerCommitment\"='$keep' where \"propertyId\"='227'"; proof 227 | cut -c1-90
}
part_b() {
  log "B1: 225 edited (area + 100), then a round that does not touch it (transfer of 223)"
  sql "update properties set area = area + 100 where \"propertyId\"='225'"
  cases counter "$(win $W/r1/223)" "$(win $W/t)"; draft_round b1 | cut -c1-160; sign_round b1; confirm_round b1 | cut -c1-200; chain_state
  proof 225; alerts; sql "update properties set area = area - 100 where \"propertyId\"='225'"; echo "after putting the true area back:"; proof 225 | cut -c1-120
  log "B2: transfer of 229 approved, then its row edited (area + 100) before the round"
  sqlv "select area from properties where \"propertyId\"='229'"
  cases counter "$(win $W/r1/229)" "$(win $W/t)"; sql "update properties set area = area + 100 where \"propertyId\"='229'"; alerts
  draft_round b2 | cut -c1-160; sign_round b2; confirm_round b2 | cut -c1-200; fetch_round b2; chain_state; alerts; proof 229 | cut -c1-120
  node -e "console.log('area in the buyer\'s signed receipt:',JSON.parse(require('fs').readFileSync(process.argv[1])).record.area)" "$(win $W/b2/229/receipt.json)"
  echo "buyer of 229 (receipt with the false area): $(holder $W/b2/229 d)"
  pnpm --filter blockchain run receipt:verify "$(win $W/b2/229/receipt.json)" 2>&1 | tail -12
}
part_c() {
  log "C: a draft whose root was replaced in the database (transfer of 221)"
  cases counter "$(win $W/r1/221)" "$(win $W/t)"; draft_round c | cut -c1-200
  local id good; id=$(jget .id < $W/c-draft.json); good=$(sqlv "select root from merkle_roots order by version desc limit 1")
  sql "update change_sets set \"newRoot\"='1234567890123456789' where id=$id"
  echo "GET drafts/open, what the portal shows and signs -> $(api $B/government/drafts/open | cut -c1-200)"
  sign_round c 1234567890123456789; chain_state; confirm_round c; alerts
  echo "a genuine holder (226) while the false root is the latest: $(holder $W/r1/226 e)"
  echo "discard -> $(api -w ' HTTP %{http_code}' -X DELETE $B/government/changesets/$id)"; alerts
  log "C: recovery: the last good root is published again, then the round is made again"
  NEW_ROOT=$good pnpm --filter blockchain run sign:root 2>&1 | grep -E '^(root|version)|Error'; alerts
  draft_round c2 | cut -c1-160; sign_round c2; confirm_round c2 | cut -c1-200; alerts; chain_state
}
part_d() {
  log "D: intruder takes plot 206: row (commitment, leaf) and tree"
  read -r C L <<< "$(cases forge "$(win $W/r1/206)" "$(win $W/forged-206)")"
  echo "before: GET /records/206 -> $(curl -s $B/records/206)"
  sql "update properties set \"ownerCommitment\"='$C', leaf='$L' where \"propertyId\"='206'"
  pnpm --filter backend run tree:bootstrap 2>&1 | grep -E 'leaves|root  '; chain_state; alerts
  proof 206 | cut -c1-200; proof 226; echo "a genuine holder (226): $(holder $W/r1/226 f)"; echo "intruder, plot 206: $(holder $W/forged-206 g)"
  echo "counter, transfer of 222: $(cases counter "$(win $W/r1/222)" "$(win $W/t)" 2>&1 | tail -3)"
  log "D: the next round holds one revocation (230), nothing about 206"
  sql "select id, status from transfer_requests where status in ('PENDING','APPROVED')"
  api -w ' HTTP %{http_code}\n' -X POST -d '{"propertyId":"230","reasonCode":5,"detailText":"E3 test revocation"}' $B/government/revocations | cut -c1-200
  draft_round d; sign_round d; confirm_round d; chain_state; alerts
  echo "intruder, plot 206: $(holder $W/forged-206 h)"; echo "true owner of 206: $(holder $W/r1/206 i)"; echo "holder of 226: $(holder $W/r1/226 j)"
  echo "GET /records/206 -> $(curl -s $B/records/206)"; echo "GET /records/206/history -> $(curl -s $B/records/206/history)"
}
for p in "$@"; do "part_$p"; done
