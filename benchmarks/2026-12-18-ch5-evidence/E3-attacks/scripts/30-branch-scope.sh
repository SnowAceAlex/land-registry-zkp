#!/usr/bin/env bash
# (4) A branch outside its area, a branch on central routes, a wrong key. Real keys, read from $W, never printed.
cd "$(dirname "$0")/../../../.." || exit 1
. benchmarks/2026-12-18-ch5-evidence/E3-attacks/scripts/lib.sh
K1=$(awk '$1=="CN01"{print $2}' "$W/office-keys.txt"); K2=$(awk '$1=="CN02"{print $2}' "$W/office-keys.txt")
J='content-type: application/json'
echo "plot 201 and 223 belong to CN01, plot 206 to CN02"
show "CN02 asks who it is" -H "x-gov-api-key: $K2" $B/government/me
show "CN02 previews a transfer of 223 (CN01)" -X POST -H "x-gov-api-key: $K2" -H "$J" -d '{"propertyId":"223"}' $B/transfers/preview
cases one "$(win "$W/r1/223")" "$(win "$W/tmp")" x > /dev/null
show "CN02 submits a transfer of 223 (CN01), body built from a real transfer proof" -X POST -H "x-gov-api-key: $K2" -H "$J" --data-binary "$(node -e "const b=JSON.parse(require('fs').readFileSync(process.argv[1]));console.log(JSON.stringify({propertyId:'223',newOwnerCommitment:b.publicSignals[4],newOwnerSecret:'1',proof:b.proof,publicSignals:b.publicSignals}))" "$(win "$W/cases/03-genuine-transfer.json")")" $B/transfers
show "CN02 requests a revocation of 223 (CN01)" -X POST -H "x-gov-api-key: $K2" -H "$J" -d '{"propertyId":"223","reasonCode":5,"detailText":"E3 test"}' $B/government/revocations
show "CN02 reads the full record of 223 (CN01)" -H "x-gov-api-key: $K2" $B/government/properties/223
show "CN02 creates a round" -X POST -H "x-gov-api-key: $K2" -H "$J" -d '{}' $B/government/changesets
show "CN02 imports a file" -H "x-gov-api-key: $K2" -F "file=@$(win "$W/plots.csv");type=text/csv" $B/government/import
show "CN02 queues an issuance" -X POST -H "x-gov-api-key: $K2" -H "$J" -d '{"propertyIds":["223"]}' $B/government/issuance-requests
show "CN02 downloads CN01's archive of round 1" -H "x-gov-api-key: $K2" $B/government/changesets/1/archives/CN01
show "wrong key on the preview route" -X POST -H "x-gov-api-key: not-a-key" -H "$J" -d '{"propertyId":"206"}' $B/transfers/preview
echo "### control: CN01 previews 223 (its own plot; the body holds the buyer's new secret, so only the status is kept)"
curl -s -o /dev/null -w 'HTTP %{http_code}\n\n' -X POST -H "x-gov-api-key: $K1" -H "$J" -d '{"propertyId":"223"}' $B/transfers/preview
echo "open procedures after all attempts: transfers $(sqlv "select count(*) from transfer_requests where status in ('PENDING','APPROVED')"), revocations $(sqlv "select count(*) from revocations where status='PENDING'")"
