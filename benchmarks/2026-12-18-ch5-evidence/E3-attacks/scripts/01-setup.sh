#!/usr/bin/env bash
# Fresh registry: 20 plots issued in round 1. Needs a Hardhat node on 8545 whose log is $W/node.log.
cd "$(dirname "$0")/../../../.." || exit 1
. benchmarks/2026-12-18-ch5-evidence/E3-attacks/scripts/lib.sh
[ -n "$(pid_on 8545)" ] || { echo "no node on 8545"; exit 1; }
log "database $DB"
docker exec land_registry_postgres createdb -U postgres $DB || exit 1
pnpm --filter backend exec prisma migrate deploy 2>&1 | tail -3
pnpm --filter backend run seed:admin-units DVHC_TPHCM.csv --province "TP.HCM" 2>&1 | tail -2
pnpm --filter backend run seed:land-offices > "$W/office-keys.txt" 2>&1 || exit 1
log "contracts"
addr_of() { (cd blockchain && K=$1 node -e "console.log(new (require('ethers').Wallet)(process.env.K).address)"); }
AUTHORITY_ADDRESS=$(addr_of "$AUTHORITY_PRIVATE_KEY") ATTESTER_ADDRESS=$(addr_of "$ATTESTER_PRIVATE_KEY") \
  pnpm --filter blockchain run deploy:localhost 2>&1 | grep -E "RootRegistry|LandRegistryVerifier|authority|attester"
# One block a second, so block.timestamp follows the wall clock as on a live network.
rpc evm_setIntervalMining '[1000]'
backend_up "$W/backend.log" || { echo "backend failed"; tail -20 "$W/backend.log"; exit 1; }
log "import 201-210 (demoImport.csv) + 221-230 (copies of plot 201 and 206, FREE)"
node -e "
const fs=require('fs');const L=fs.readFileSync('blockchain/fixtures/demoImport.csv','utf8').trim().split(/\r?\n/);
const a=L.find(l=>l.startsWith('201,')),b=L.find(l=>l.startsWith('206,'));
for(let i=0;i<10;i++){const id=221+i;const s=(i%2?b:a);L.push(s.replace(/^\d+/,id).replace(/CT \d+/,'CT 3001'+(10+i)).replace(/CS\d+/,'CS401'+(10+i)))}
fs.writeFileSync(process.argv[1],L.join('\n')+'\n')" "$(win "$W/plots.csv")"
curl -s -H "x-gov-api-key: $GOV_API_KEY" -F "file=@$(win "$W/plots.csv");type=text/csv" "$B/government/import"; echo
api -X POST $B/government/issuance-requests -d '{"propertyIds":["201","202","203","204","205","206","207","208","209","210","221","222","223","224","225","226","227","228","229","230"]}' > "$W/requests.json"; head -c 400 "$W/requests.json"; echo
draft_round r1; sign_round r1; confirm_round r1; fetch_round r1
chain_state
sqlv "select p.\"propertyId\"||' '||coalesce(o.code,'-')||' '||p.\"encumbranceStatus\"||' '||p.status from properties p left join land_offices o on o.id=p.\"landOfficeId\" order by p.id"
