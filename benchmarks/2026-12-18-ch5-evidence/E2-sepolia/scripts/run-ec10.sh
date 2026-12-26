#!/usr/bin/env bash
# EC10 trial: backend on 3002 over the clone, then run-ec10.js. Arguments: two bundle folders OUTSIDE the repository.
. "$(dirname "$0")/env.sh"
[ -z "$(pid_on 3002)" ] || { echo "port 3002 busy"; exit 1; }
( cd web-app/backend && exec node dist/web-app/backend/src/main ) 2>&1 | redact > "$E2/raw/backend-3002-ec10.log" &
for _ in $(seq 1 120); do [ -n "$(pid_on 3002)" ] && break; sleep 1; done
PID=$(pid_on 3002); [ -n "$PID" ] || { echo "backend did not start"; exit 1; }
trap 'taskkill //PID "$PID" //F >/dev/null 2>&1' EXIT
node "$E2/scripts/run-ec10.js" "$1" "$2" "$(cygpath -m "$E2/raw/ec10")" 2>&1 | redact
