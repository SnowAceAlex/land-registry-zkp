#!/usr/bin/env bash
# Sourced by the E2 scripts. Points everything at the bench contracts on Sepolia, on a CLONE of the bench database.
# Reads the RPC URL from the root .env without printing it; `redact` hides it in any log.
ROOT=/d/thesis/land-registry-zkp
E2=$ROOT/benchmarks/2026-12-18-ch5-evidence/E2-sepolia
cd "$ROOT" || exit 1
SEP=$(sed -n 's/^SEPOLIA_RPC_URL=//p' .env | tr -d '\r"'"'")
[ -n "$SEP" ] || { echo "no SEPOLIA_RPC_URL"; exit 1; }
export RPC_URL=$SEP CHAIN_NETWORK=sepolia-bench THROTTLE_LIMIT=1000000 REVOCATION_CAP=989 PORT=3002
DB=${DB:-land_registry_ch5_e2}
export DATABASE_URL="postgresql://postgres:postgres@localhost:5433/$DB?schema=public"
redact() { sed -u -e "s#${SEP}#<SEPOLIA_RPC_URL>#g" -e 's/\x1b\[[0-9;]*m//g'; }
psqld() { docker exec land_registry_postgres psql -U postgres -d "$1" -At -c "$2"; }
pid_on() { netstat -ano | awk -v p=":$1" '$2 ~ p"$" && $4=="LISTENING" {print $5; exit}'; }
