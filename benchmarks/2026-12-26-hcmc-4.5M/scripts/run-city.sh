#!/usr/bin/env bash
# City-scale benchmark, 4.5 million plots, on an isolated copy of the committed code (nothing in the working tree is used or changed).
#   W=<copy of the repo, installed, built, with copy-only.patch applied> bash run-city.sh sepolia|hardhat
# Same workload, caps and order of steps as benchmarks/2026-11-12-hcmc-4.5M-final/scripts/run-bench-{hardhat,sepolia}.sh.
# Needs land_registry_bench_1226_{hh,sepolia}: fresh clones of land_registry_bench_final with all migrations applied.
STAGE=$1
RUN=/d/thesis/land-registry-zkp/benchmarks/2026-12-26-hcmc-4.5M
OUT=$RUN/data/phase3-$STAGE
[ -d "$W/blockchain" ] || { echo "set W to the copy of the repo"; exit 1; }
cd "$W" && mkdir -p "$OUT" || exit 1
SEP=$(sed -n 's/^SEPOLIA_RPC_URL=//p' .env | tr -d '\r"'"'")
redact() { sed -u -e "s#${SEP}#<SEPOLIA_RPC_URL>#g" -e 's/\x1b\[[0-9;]*m//g'; }
log() { echo "[$(date +%T)] $*"; }
pid_on() { netstat -ano | awk -v p=":$1" '$2 ~ p"$" && $4=="LISTENING" {print $5; exit}'; }
wait_port() { for _ in $(seq 1 600); do [ -n "$(pid_on "$1")" ] && return 0; sleep 1; done; return 1; }
STARTED=""
cleanup() { [ -n "${SAMPLER:-}" ] && kill "$SAMPLER" 2>/dev/null; for port in $STARTED; do p=$(pid_on "$port"); [ -n "$p" ] && taskkill //PID "$p" //T //F >/dev/null 2>&1; done; }
fail() { log "FAILED: $*"; cleanup; exit 1; }
psqlc() { docker exec land_registry_postgres psql -U postgres -d "$1" -At -c "$2"; }
# Genesis root of the seeded register (4,500,000 rows, 15,750,005 nodes), from the seed of 12/11.
ROOT=1706580175563322711129566830727256786598295763933123925857710025217976589057

case $STAGE in
  hardhat) DB=land_registry_bench_1226_hh; DAYS=22; SIGN=sign:root; PORTS="3001 8545"
    export CHAIN_NETWORK=localhost RPC_URL=http://127.0.0.1:8545 REVOCATION_CAP=591 AUTHORITY_ADDRESS= ;;
  sepolia) DB=land_registry_bench_1226_sepolia; DAYS=5; SIGN=sign:root:sepolia; PORTS="3001"
    export CHAIN_NETWORK=sepolia REVOCATION_CAP=989 ;;
  *) echo "stage: sepolia | hardhat"; exit 1 ;;
esac
export THROTTLE_LIMIT=1000000 DATABASE_URL="postgresql://postgres:postgres@localhost:5433/$DB?schema=public"
for port in $PORTS; do [ -n "$(pid_on "$port")" ] && { log "port $port is in use by another program"; exit 1; }; done
[ "$(psqlc $DB "select count(*) from change_sets")" = 0 ] || { log "$DB is not a fresh clone"; exit 1; }

{ echo "node $(node -v)"; powershell.exe -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; 'free RAM MB ' + [int]((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1KB); 'power ' + [System.Windows.Forms.SystemInformation]::PowerStatus.PowerLineStatus"; date; } | tr -d '\r' > "$OUT/machine.txt"

if [ $STAGE = hardhat ]; then
  log "start node"; STARTED="8545"
  pnpm --filter blockchain run node > "$OUT/hardhat-node.log" 2>&1 &
  wait_port 8545 || fail "hardhat node did not start"
fi
log "deploy the contracts ($STAGE)"
pnpm --filter blockchain run deploy:$CHAIN_NETWORK 2>&1 | redact > "$OUT/deploy.txt"; [ "${PIPESTATUS[0]}" = 0 ] || fail deploy
cp blockchain/deployments/$CHAIN_NETWORK.json "$OUT/deployment.json"
log "publish the genesis root"
NEW_ROOT=$ROOT pnpm --filter blockchain run $SIGN 2>&1 | redact > "$OUT/genesis.txt"; [ "${PIPESTATUS[0]}" = 0 ] || fail genesis

log "start the back end"; STARTED="$STARTED 3001"
pnpm --filter backend run start 2>&1 | redact > "$OUT/backend.log" &
wait_port 3001 || fail "backend did not start"
BPID=$(pid_on 3001)
( while true; do m=$(tasklist //FI "PID eq $BPID" //FO CSV //NH 2>/dev/null | awk -F'","' '{gsub(/[",K ]/,"",$5); print $5}'); echo "$(date +%s),$m"; sleep 2; done ) > "$OUT/backend-rss.csv" &
SAMPLER=$!

log "replay $DAYS working days"
DAYS=$DAYS TRANSFERS=$([ $STAGE = hardhat ] && echo 65868 || echo $((2994 * DAYS))) REVOCATIONS=$([ $STAGE = hardhat ] && echo 20890 || echo $((950 * DAYS))) \
  pnpm --filter backend run bench:month 2>&1 | redact > "$OUT/month.txt"; [ "${PIPESTATUS[0]}" = 0 ] || fail "bench:month"
cp "$(ls -t blockchain/bench/results/*/month.json | head -1)" "$OUT/month.json"
log "gas of every round, from the receipts"
(cd blockchain && node "$(cygpath -m $RUN)/scripts/round-gas.js" "$(cygpath -m "$OUT")") 2>&1 | redact || fail "round gas"

if [ $STAGE = hardhat ]; then
  log "confirm breakdown"; SAMPLE=200 pnpm --filter backend run bench:confirm-breakdown 2>&1 | redact > "$OUT/confirm-breakdown.txt"
fi
log "proof load"
load() { env "$@" REQUESTS=2000 SAMPLE=2000 pnpm --filter blockchain run bench:proof-load 2>&1 | redact >> "$OUT/proof-load.txt"; }
for c in 1 4 16 50; do load CONCURRENCY=$c; done
for c in 1 4 50; do load ETAG=1 CONCURRENCY=$c; done
for c in 1 4 16 50; do load ROUTE=attestation CONCURRENCY=$c; done
log "check sampled paths against the root on the chain"
for try in 1 2 3; do # a lost connection only: a wrong tree fails all three times
  RPC_URL=$([ $STAGE = sepolia ] && echo "$SEP" || echo "$RPC_URL") SAMPLE=3200 pnpm --filter blockchain exec ts-node scripts/bench/treeCheck.ts 2>&1 | redact > "$OUT/tree-check.txt"
  grep -q '"failures": \[\]' "$OUT/tree-check.txt" && break; log "tree check: attempt $try did not pass"; cp "$OUT/tree-check.txt" "$OUT/tree-check-failed-$try.txt"
done
psqlc $DB "select 'db', pg_size_pretty(pg_database_size(current_database())) union all select relname, pg_size_pretty(pg_total_relation_size(relid)) from pg_catalog.pg_statio_user_tables order by 1" > "$OUT/db-size-after.txt"
cleanup
log "STAGE $STAGE DONE"
