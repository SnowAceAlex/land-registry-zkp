#!/usr/bin/env bash
# EC6: every route the server publishes, called without a key; then the stored state and the events of the contracts.
cd "$(dirname "$0")/../../../.." || exit 1
. benchmarks/2026-12-18-ch5-evidence/E3-attacks/scripts/lib.sh
curl -s http://localhost:3003/api/docs-json > "$W/openapi.json"
node -e "
const d=JSON.parse(require('fs').readFileSync(process.argv[1]));const open=[],gated=[];
for(const [p,m] of Object.entries(d.paths))for(const [v,o] of Object.entries(m))((o.security||[]).length?gated:open).push(v.toUpperCase()+' '+p);
console.log('routes documented as open ('+open.length+'):\n  '+open.join('\n  ')+'\nroutes documented as gated ('+gated.length+')');
(async()=>{const bad=[];for(const r of gated){const [v,p]=r.split(' ');const u='http://localhost:3003'+p.replace(/\{id\}/,'1').replace(/\{kind\}/,'transfer').replace(/\{officeCode\}/,'CN01').replace(/\{propertyId\}/,'206');
const s=(await fetch(u,{method:v,headers:{'content-type':'application/json'},body:v==='GET'?undefined:'{}'})).status;if(s!==401)bad.push(r+' -> '+s);}
console.log('gated routes called without a key that did not answer 401:',bad.length?bad:'none');
const s=(await fetch('http://localhost:3003/api/government/operations/overview',{headers:{'x-gov-api-key':'wrong'}}));console.log('wrong key ->',s.status,await s.text())})()" "$(win "$W/openapi.json")"
echo; echo "######## sample answers"
show "GET /records?take=2" "$B/records?take=2"
show "GET /records/201 (transferred once)" $B/records/201
show "GET /records/201/history" $B/records/201/history
show "GET /records/201/lineage" $B/records/201/lineage
show "GET /proof/206" $B/proof/206
show "GET /proof/206/attestation" $B/proof/206/attestation
show "GET /public/config" $B/public/config
show "POST /records" -X POST -H 'content-type: application/json' -d '{}' $B/records
show "PUT /records/206" -X PUT -H 'content-type: application/json' -d '{}' $B/records/206
show "DELETE /records/206" -X DELETE $B/records/206
show "POST /proof/verify with {}" -X POST -H 'content-type: application/json' -d '{}' $B/proof/verify
echo "### docs"; curl -s -o /dev/null -w "GET /docs HTTP %{http_code}\n" $B/docs; curl -s -o /dev/null -w "GET /docs-json HTTP %{http_code}\n" $B/docs-json
show "GET /government/properties/206 without a key" $B/government/properties/206
show "POST /transfers/preview without a key" -X POST -H 'content-type: application/json' -d '{"propertyId":"206"}' $B/transfers/preview
echo "######## a plot that is imported but not issued, and one with an open procedure: see 20-tamper.txt and 02"
