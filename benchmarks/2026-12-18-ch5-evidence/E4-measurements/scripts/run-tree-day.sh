#!/usr/bin/env bash
# EC9 on the tree: day 1 of the month in full, day 2 queued, then three timed runs of day 2 as ONE
# round (cap 989, as on Sepolia), each on a fresh clone of the queued state. Nothing else may run.
cd "$(dirname "$0")/../../../.." || exit 1
OUT=$PWD/benchmarks/2026-12-18-ch5-evidence/E4-measurements/tree-day
SRC=benchmarks/2026-11-12-hcmc-4.5M-final
PRISTINE=land_registry_bench_final
QUEUED=land_registry_ch5_e4_queued
RUNDB=land_registry_ch5_e4_run
export CHAIN_NETWORK=localhost RPC_URL=http://127.0.0.1:8545 REVOCATION_CAP=591 THROTTLE_LIMIT=1000000
mkdir -p "$OUT"; rm -f "$OUT"/run-*.json

log() { echo "[$(date +%T)] $*"; }
psqlc() { docker exec land_registry_postgres psql -U postgres -At -c "$1"; }
db_url() { echo "postgresql://postgres:postgres@localhost:5433/$1?schema=public"; }
pid_on() { netstat -ano | awk -v p=":$1" '$2 ~ p"$" && $4=="LISTENING" {print $5; exit}'; }
wait_port() { for _ in $(seq 1 600); do [ -n "$(pid_on "$1")" ] && return 0; sleep 1; done; return 1; }
stop_port() {
  local p; p=$(pid_on "$1"); [ -n "$p" ] && taskkill //PID "$p" //T //F >/dev/null 2>&1
  for _ in $(seq 1 30); do [ -z "$(pid_on "$1")" ] && return 0; sleep 1; done
}
clone_db() { psqlc "DROP DATABASE IF EXISTS $2" >/dev/null && docker exec land_registry_postgres createdb -U postgres -T "$1" "$2"; }

[ -z "$(pid_on 3001)" ] && [ -z "$(pid_on 8545)" ] || { log "FAILED: ports 3001/8545 busy"; exit 1; }
cp blockchain/deployments/localhost.json "$OUT/localhost.json.user" || exit 1
down() {
  stop_port 3001; stop_port 8545
  cp "$OUT/localhost.json.user" blockchain/deployments/localhost.json && rm "$OUT/localhost.json.user"
  psqlc "DROP DATABASE IF EXISTS $RUNDB" >/dev/null; psqlc "DROP DATABASE IF EXISTS $QUEUED" >/dev/null
}
trap down EXIT

log "clone $PRISTINE -> $QUEUED"
clone_db $PRISTINE $QUEUED || { log "FAILED: clone"; exit 1; }
DATABASE_URL=$(db_url $QUEUED) pnpm --filter backend exec prisma migrate deploy > "$OUT/migrate.txt" 2>&1 || { log "FAILED: migrate"; exit 1; }
ROOT=$(sed -n 's/.*"root": *"\([0-9]*\)".*/\1/p' $SRC/data/phase3-hardhat/seed.json)
pnpm --filter blockchain run node > "$OUT/hardhat-node.log" 2>&1 &
wait_port 8545 || exit 1
pnpm --filter blockchain run deploy:localhost > "$OUT/deploy.txt" 2>&1
grep -q '^deployment record' "$OUT/deploy.txt" || { log "FAILED: deploy"; exit 1; }
NEW_ROOT=$ROOT pnpm --filter blockchain run sign:root > "$OUT/genesis.txt" 2>&1
grep -q '^BENCH_RESULT .*"rootVersion":1}' "$OUT/genesis.txt" || { log "FAILED: genesis"; exit 1; }
DATABASE_URL=$(db_url $QUEUED) pnpm --filter backend run start > "$OUT/backend.log" 2>&1 &
wait_port 3001 || exit 1

log "day 1 in full, day 2 queued only"
# The shim forgives a Node 24 crash on exit once sign:root has printed its result (see shim/pnpm.cmd).
export REAL_PNPM; REAL_PNPM=$(cmd //c "where pnpm" | tr -d '\r' | grep -i '\.cmd$' | head -1)
PATH="$PWD/benchmarks/2026-12-18-ch5-evidence/E4-measurements/scripts/shim:$PATH" \
  DATABASE_URL=$(db_url $QUEUED) STOP_BEFORE_DRAFT_DAY=2 \
  pnpm --filter backend run bench:month > "$OUT/month.txt" 2>&1 || { log "FAILED: bench:month"; exit 1; }
stop_port 3001

for run in 1 2 3; do
  log "run $run"
  clone_db $QUEUED $RUNDB || { log "FAILED: clone run $run"; exit 1; }
  psqlc "CHECKPOINT" >/dev/null
  sleep 20
  DATABASE_URL=$(db_url $RUNDB) REVOCATION_CAP=989 OUT="$OUT/run-$run.json" \
    node benchmarks/2026-12-18-ch5-evidence/E4-measurements/scripts/tree-day.cjs > "$OUT/run-$run.txt" 2>&1
  [ -s "$OUT/run-$run.json" ] || { log "FAILED: run $run"; exit 1; }
done
log "DONE"
