#!/usr/bin/env bash
# Re-run of the verification-page cases after the fail-closed fix (19/12): node silent, node partly silent, issuer links unreadable.
# Own work folder, own database, own node; the user's localhost.json and .next are put back at the end.
cd "$(dirname "$0")/../../../.." || exit 1
SP=/c/Users/Snow_Ace/AppData/Local/Temp/claude/s/017920921222/scratchpad
L=$SP/fixscripts; mkdir -p $L "$SP/e5"
S=benchmarks/2026-12-18-ch5-evidence/E3-attacks/scripts
sed "s#scratchpad/e3#scratchpad/e5#; s#land_registry_ch5_e3#land_registry_ch5_fix#" $S/lib.sh > $L/lib.sh
sed "s#^cd .*#cd $PWD || exit 1#; s#^\. .*lib.sh#. $L/lib.sh#" $S/01-setup.sh > $L/01-setup.sh
OUT=$PWD/benchmarks/2026-12-18-ch5-evidence/E3-attacks/logs
W=$SP/e5
for p in 8545 3003 3010; do netstat -ano | grep -q ":$p .*LISTENING" && { echo "port $p busy"; exit 1; }; done
cp blockchain/deployments/localhost.json $W/localhost.json.user
[ -d web-app/frontend/.next ] && { mv web-app/frontend/.next web-app/frontend/.next.user || exit 1; }
stop() { local p; p=$(netstat -ano | awk -v p=":$1" '$2 ~ p"$" && $4=="LISTENING" {print $5; exit}'); [ -n "$p" ] && taskkill //PID "$p" //T //F > /dev/null 2>&1; }
down() {
  stop 3010; stop 3003; stop 8545; sleep 2
  cp $W/localhost.json.user blockchain/deployments/localhost.json
  rm -r web-app/frontend/.next 2>/dev/null; [ -d web-app/frontend/.next.user ] && mv web-app/frontend/.next.user web-app/frontend/.next
  docker exec land_registry_postgres psql -U postgres -At -c "DROP DATABASE IF EXISTS land_registry_ch5_fix" > /dev/null
  rm -r "$W"; echo "cleaned"
}
trap down EXIT
(cd blockchain && exec npx hardhat node) > $W/node.log 2>&1 < /dev/null &
for _ in $(seq 60); do grep -q "Account #19" $W/node.log && break; sleep 1; done
bash $L/01-setup.sh > $W/setup.txt 2>&1 || { tail -20 $W/setup.txt; exit 1; }
tail -22 $W/setup.txt | head -3
. $L/lib.sh
E3REAL=benchmarks/2026-12-18-ch5-evidence/E3-attacks
(cd web-app/frontend && CHAIN_NETWORK=localhost NEXT_PUBLIC_BACKEND_URL=http://localhost:3003 exec npx next dev --webpack -p 3010) > $W/frontend.log 2>&1 < /dev/null &
wait_port 3010 || { echo "no front end"; exit 1; }
cases prepare "$(win $W/r1/206)" "$(win $W/old)"
api -X POST $B/government/revocations -d '{"propertyId":"227","reasonCode":1,"detailText":"after-fix run"}' | cut -c1-120; echo
draft_round r2 | cut -c1-120; sign_round r2; confirm_round r2 | cut -c1-160
curl -s http://localhost:3010/en/resident/verify > /dev/null   # compile the page before the proofs are made
sync_clock 1000
cases build "$(win $W/r1/206)" "$(win $W/r1/223)" "$(win $W/cases)"; sleep 5
{ echo "After the fix. Node answering:"; mkdir -p $W/ok; cp $W/cases/0*.json $W/cases/12*.json $W/cases/17*.json $W/ok/; pages cases "$(win $W/ok)"; } > $OUT/50-after-fix-node-up.txt
VERIFIER=$(node -p "require('./blockchain/deployments/localhost.json').contracts.LandRegistryVerifier") pages partial "$(win $W/cases)" > $OUT/52-after-fix-partial-node.txt
pages rpcdown "$(win $W/cases)" "$(win $W/r1/206)" > $OUT/51-after-fix-rpc-down.txt
{ echo "Issuer audit tab, node answering, genuine proof, receipt with an unreadable issuer block:"
  node -e "
    const fs=require('fs');const r=JSON.parse(fs.readFileSync(process.argv[1]));const w=(n,f)=>{const c=structuredClone(r);f(c.issuer);fs.mkdirSync(process.argv[2],{recursive:true});fs.writeFileSync(process.argv[2]+'/'+n+'.json',JSON.stringify(c))};
    w('genuine',()=>{});w('certificate-unreadable',i=>{i.IssuerCertificateChain='x'});w('signature-unreadable',i=>{i.ethereumAccountSignature='not base64!!'})" "$(win $W/r1/206/receipt.json)" "$(win $W/rc)"
  cases one "$(win $W/r1/206)" "$(win $W/t)" g > /dev/null; sleep 3
  for n in genuine certificate-unreadable signature-unreadable; do echo "$n: $(pages verify "$(win $W/t/g.json)" "$(win $W/rc/$n.json)" | head -1)"; done
} > $OUT/53-after-fix-issuer-unreadable.txt
echo done
