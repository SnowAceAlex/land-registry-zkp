#!/usr/bin/env bash
# EC2, parts a/b: rebuild the whole tree of the CLONE from its ISSUED rows (tree:bootstrap).
# The comparison with latestRoot read from Sepolia is done by compare-rebuild.sh.
. "$(dirname "$0")/env.sh"
[ "$DB" = land_registry_ch5_e2 ] || { echo "refusing: only the clone may be rebuilt"; exit 1; }
LOG=$E2/raw/rebuild.txt
date -u +"started %FT%TZ" > "$E2/raw/rebuild-times.txt"
( cd web-app/backend && exec node -r ts-node/register scripts/tree-bootstrap.ts ) 2>&1 | redact > "$LOG" &
until grep -q "elapsed:" "$LOG" || [ -z "$(jobs -r)" ]; do sleep 10; done
sleep 20
date -u +"finished %FT%TZ" >> "$E2/raw/rebuild-times.txt"
tail -12 "$LOG"
jobs -r | grep -q . && echo "process still running after the result was printed"
wait
