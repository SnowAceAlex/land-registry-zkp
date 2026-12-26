#!/usr/bin/env bash
# EC2, part c: sample Merkle paths of the tree that the five rounds updated step by step,
# and recompute the root against latestRoot of the bench RootRegistry on Sepolia.
. "$(dirname "$0")/env.sh"
[ -z "$(pid_on 3002)" ] || { echo "port 3002 busy"; exit 1; }
( cd web-app/backend && exec node dist/web-app/backend/src/main ) 2>&1 | redact > "$E2/raw/backend-3002.log" &
for _ in $(seq 1 120); do [ -n "$(pid_on 3002)" ] && break; sleep 1; done
PID=$(pid_on 3002); echo "backend pid $PID"; [ -n "$PID" ] || exit 1
trap 'taskkill //PID "$PID" //F >/dev/null 2>&1' EXIT
{
  psqld $DB "select \"propertyId\" from transfer_requests where status='PUBLISHED' order by id limit 500"
  psqld $DB "select l.\"successorPropertyId\" from property_lineage l join properties p on p.\"propertyId\" = l.\"successorPropertyId\" where p.status = 'ISSUED' order by 1 limit 500"
  psqld $DB "select \"propertyId\" from properties where status = 'REVOKED' order by id limit 200"
} > "$E2/raw/extra-ids.txt"
wc -l < "$E2/raw/extra-ids.txt"
API_BASE=http://localhost:3002/api SAMPLE=2000 EXTRA_IDS_FILE=$(cygpath -w "$E2/raw/extra-ids.txt") \
  pnpm --filter blockchain exec ts-node scripts/bench/treeCheck.ts 2>&1 | redact > "$E2/raw/tree-check.txt"
echo "treeCheck exit ${PIPESTATUS[0]}"
