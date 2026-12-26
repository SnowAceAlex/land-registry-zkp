#!/usr/bin/env bash
# Shared setup for the E3 runs. Sourced from the repo root. Nothing secret is written to the repo:
# bundles, office keys and the throw-away GOV_API_KEY live in $W, outside the repo.
E3=benchmarks/2026-12-18-ch5-evidence/E3-attacks
W=/c/Users/Snow_Ace/AppData/Local/Temp/claude/s/017920921222/scratchpad/e3
DB=land_registry_ch5_e3
B=http://localhost:3003/api
export CHAIN_NETWORK=localhost RPC_URL=http://127.0.0.1:8545 REVOCATION_CAP=591 THROTTLE_LIMIT=1000000
export PORT=3003 FRONTEND_URL=http://localhost:3010 API_BASE=$B
export DATABASE_URL="postgresql://postgres:postgres@localhost:5433/$DB?schema=public"
[ -f "$W/gov.key" ] || node -e "process.stdout.write(require('crypto').randomBytes(24).toString('hex'))" > "$W/gov.key"
GOV_API_KEY=$(cat "$W/gov.key"); export GOV_API_KEY
# Hardhat's public test accounts, read from the node's own banner: #0 deployer + authority, #1 local attester.
hh_key() { sed -n 's/^Private Key: *\(0x[0-9a-fA-F]*\).*/\1/p' "$W/node.log" 2>/dev/null | sed -n "$1p"; }
AUTHORITY_PRIVATE_KEY=$(hh_key 1); ATTESTER_PRIVATE_KEY=$(hh_key 2); export AUTHORITY_PRIVATE_KEY ATTESTER_PRIVATE_KEY

log() { echo "[$(date +%T)] $*"; }
win() { cygpath -w "$1"; }
psqlc() { docker exec land_registry_postgres psql -U postgres -At -c "$1"; }
sql() { docker exec land_registry_postgres psql -U postgres -d $DB -c "$1"; }
sqlv() { docker exec land_registry_postgres psql -U postgres -d $DB -At -c "$1"; }
pid_on() { netstat -ano | awk -v p=":$1" '$2 ~ p"$" && $4=="LISTENING" {print $5; exit}'; }
wait_port() { for _ in $(seq 1 120); do [ -n "$(pid_on "$1")" ] && return 0; sleep 1; done; return 1; }
api() { curl -s -H "x-gov-api-key: $GOV_API_KEY" -H 'content-type: application/json' "$@"; }
# show <label> <curl args...>: prints the request line, the body and the status
show() { local l=$1; shift; echo "### $l"; curl -s -w '\nHTTP %{http_code}\n\n' "$@"; }
jget() { node -e "let s='';process.stdin.on('data',c=>s+=c).on('end',()=>{const v=eval('JSON.parse(s)'+process.argv[1]);console.log(typeof v==='object'?JSON.stringify(v):v)})" "$1"; }
rpc() { curl -s -X POST -H 'content-type: application/json' --data "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"$1\",\"params\":${2:-[]}}" http://127.0.0.1:8545; echo; }
chain_state() { (cd blockchain && node -e "
const {ethers}=require('ethers');const d=require('./deployments/localhost.json');
const r=new ethers.Contract(d.contracts.RootRegistry,['function latestRoot() view returns(bytes32)','function rootVersion() view returns(uint256)'],new ethers.JsonRpcProvider('http://127.0.0.1:8545'));
Promise.all([r.latestRoot(),r.rootVersion()]).then(([a,b])=>{console.log('chain latestRoot =',BigInt(a).toString(),' version',b.toString());process.exit(0)})"); }
overview() { api $B/government/operations/overview | node -e "let s='';process.stdin.on('data',c=>s+=c).on('end',()=>{const j=JSON.parse(s);console.log(JSON.stringify({registry:{...j.registry,lastTxHash:undefined},openDraft:j.openDraft,alerts:j.alerts},null,1))})"; }
backend_up() {  # $1 log file
  (cd web-app/backend && exec node dist/web-app/backend/src/main) > "$1" 2>&1 < /dev/null &
  wait_port 3003
}
backend_down() { local p; p=$(pid_on 3003); [ -n "$p" ] && taskkill //PID "$p" //T //F > /dev/null 2>&1; sleep 1; }
# publish_round <label>: draft -> sign:root -> confirm -> download archives to $W/<label>
draft_round() { api -X POST $B/government/changesets > "$W/$1-draft.json"; cat "$W/$1-draft.json"; echo; }
sign_round() {  # $1 label, $2 root (default: the draft's)
  local root=${2:-$(jget '.newRoot' < "$W/$1-draft.json")}
  node -e "let s='';process.stdin.on('data',c=>s+=c).on('end',()=>{const c=JSON.parse(s).revocationCalldata;console.log(JSON.stringify(c.propertyIds.map((p,i)=>({propertyId:p,reasonCode:c.reasonCodes[i],detailHash:c.detailHashes[i]}))))})" < "$W/$1-draft.json" > "$W/$1-rev.json"
  if [ "$(cat "$W/$1-rev.json")" = "[]" ]; then NEW_ROOT=$root pnpm --filter blockchain run sign:root
  else NEW_ROOT=$root REVOCATIONS_FILE=$(win "$W/$1-rev.json") pnpm --filter blockchain run sign:root; fi > "$W/$1-sign.txt" 2>&1
  grep -E '^(root|version|revoked|txHash)|Error' "$W/$1-sign.txt"
}
confirm_round() {
  local id tx; id=$(jget '.id' < "$W/$1-draft.json"); tx=$(sed -n 's/^txHash *\(0x[0-9a-f]*\).*/\1/p' "$W/$1-sign.txt")
  api -w '\nHTTP %{http_code}\n' -X POST $B/government/changesets/$id/confirm -d "{\"txHash\":\"$tx\"}"
}
fetch_round() {
  local id code; id=$(jget '.id' < "$W/$1-draft.json"); mkdir -p "$W/$1"
  for code in $(api $B/government/changesets/$id/archives | node -e "let s='';process.stdin.on('data',c=>s+=c).on('end',()=>{const j=JSON.parse(s);(Array.isArray(j)?j:j.items).forEach(a=>console.log(a.officeCode))})"); do
    api -o "$W/$1-$code.zip" $B/government/changesets/$id/archives/$code; unzip -o -q "$W/$1-$code.zip" -d "$W/$1"; done
  ls "$W/$1"
}
verify_api() {  # $1 body file, $2 onChain
  node -e "const b=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));b.onChain=process.argv[2]==='true';process.stdout.write(JSON.stringify(b))" "$(win "$1")" "$2" > "$W/body.tmp"
  curl -s -w ' HTTP %{http_code}\n' -X POST -H 'content-type: application/json' --data-binary @"$W/body.tmp" $B/proof/verify
}
verify_chain() { pnpm --filter blockchain exec ts-node scripts/bench/verifyOnChain.ts "$(win "$1")" 2>&1 | grep -E "valid|REVERT"; }
cases() { TS_NODE_PROJECT=blockchain/tsconfig.json TS_NODE_TRANSPILE_ONLY=1 blockchain/node_modules/.bin/ts-node $E3/scripts/attack-cases.ts "$@"; }
export PLAYWRIGHT=$(cygpath -m "$(ls -d /c/Users/*/AppData/Local/npm-cache/_npx/*/node_modules/playwright-core | head -1)")
pages() { node $E3/scripts/page.js "$@"; }
# Put block time back on the wall clock (several transactions in one second push it ahead), then mine every $1 ms.
sync_clock() { { rpc evm_setIntervalMining '[0]'; sleep 8; rpc evm_setNextBlockTimestamp "[$(date +%s)]"; rpc evm_mine; rpc evm_setIntervalMining "[${1:-1000}]"; } > /dev/null; }
drift() { rpc eth_getBlockByNumber '["latest",false]' | node -e "let s='';process.stdin.on('data',c=>s+=c).on('end',()=>{const b=JSON.parse(s).result;console.log('wall clock - block time =',Math.floor(Date.now()/1000)-parseInt(b.timestamp),'s')})"; }
