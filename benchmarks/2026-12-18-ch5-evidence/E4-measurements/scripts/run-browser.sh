#!/usr/bin/env bash
# EC7/EC4/EC5 in Chrome against the bench registry on Sepolia (read only: no transaction is sent).
# Needs: repo .env with SEPOLIA_RPC_URL, GOV_API_KEY, ATTESTER_PRIVATE_KEY; PLAYWRIGHT and WORK (outside the repo).
cd "$(dirname "$0")/../../../.." || exit 1
REPO=$PWD
HERE=$REPO/benchmarks/2026-12-18-ch5-evidence/E4-measurements
OUT=$HERE/${RUN_NAME:-browser}
DB=land_registry_ch5_e4_web
DEPLOY=blockchain/deployments/sepolia-bench.json
URL="postgresql://postgres:postgres@localhost:5433/$DB?schema=public"
mkdir -p "$OUT" "$WORK"
log() { echo "[$(date +%T)] $*"; }
psqlc() { docker exec land_registry_postgres psql -U postgres -At -c "$1"; }
pid_on() { netstat -ano | awk -v p=":$1" '$2 ~ p"$" && $4=="LISTENING" {print $5; exit}'; }
wait_port() { for _ in $(seq 1 600); do [ -n "$(pid_on "$1")" ] && return 0; sleep 1; done; return 1; }
stop_port() { local p; p=$(pid_on "$1"); [ -n "$p" ] && taskkill //PID "$p" //T //F >/dev/null 2>&1; sleep 2; }
env_of() { sed -n "s/^$1=//p" .env | head -1 | tr -d '"\r'; }

[ -z "$(pid_on 3000)" ] && [ -z "$(pid_on 3001)" ] || { log "FAILED: ports busy"; exit 1; }
[ -e "$DEPLOY" ] && { log "FAILED: $DEPLOY exists"; exit 1; }
cp benchmarks/2026-11-12-hcmc-4.5M-final/data/phase3-sepolia/sepolia.json.bench "$DEPLOY"
if [ -d web-app/frontend/.next ]; then
  mv web-app/frontend/.next web-app/frontend/.next.user || { rm -f "$DEPLOY"; log "FAILED: .next is in use"; exit 1; }
fi
down() {
  stop_port 3000; stop_port 3001
  rm -f "$DEPLOY"
  rm -r web-app/frontend/.next 2>/dev/null
  [ -d web-app/frontend/.next.user ] && mv web-app/frontend/.next.user web-app/frontend/.next
  psqlc "DROP DATABASE IF EXISTS $DB" >/dev/null
}
trap down EXIT

log "clone database"
psqlc "DROP DATABASE IF EXISTS $DB" >/dev/null
docker exec land_registry_postgres createdb -U postgres -T land_registry_bench_final_sepolia $DB || exit 1
DATABASE_URL=$URL pnpm --filter backend exec prisma migrate deploy > "$OUT/migrate.txt" 2>&1 || { log "FAILED: migrate"; exit 1; }
log "build front end"
CHAIN_NETWORK=sepolia-bench pnpm --filter frontend run build > "$OUT/build.txt" 2>&1 || { log "FAILED: build"; exit 1; }
export CHAIN_NETWORK=sepolia-bench
DATABASE_URL=$URL RPC_URL=$(env_of SEPOLIA_RPC_URL) THROTTLE_LIMIT=1000000 PORT=3001 \
  pnpm --filter backend run start > "$WORK/backend.log" 2>&1 &
pnpm --filter frontend run start > "$WORK/frontend.log" 2>&1 &
wait_port 3001 && wait_port 3000 || { log "FAILED: servers"; exit 1; }
DATABASE_URL=$URL N=8 OUT="$WORK/bundles" node "$HERE/scripts/extract-bundles.cjs" > "$OUT/plots.json" || exit 1
sleep 15
log "measure"
BUNDLES="$WORK/bundles" BUNDLES_TMP="$WORK" GOV_API_KEY=$(env_of GOV_API_KEY) OUT="$OUT" \
  node "$HERE/scripts/browser-proofs.cjs" > "$OUT/summary.txt" 2>&1 || { log "FAILED: measure"; exit 1; }
log "DONE"
