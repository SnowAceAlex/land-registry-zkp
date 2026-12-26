#!/usr/bin/env bash
# E2 for thesis Chapter 4: three test suites, two builds, lint. Run from the repo root in Git Bash.
# Each step writes its full output to a file here and appends its exit code; a failing step does not stop the rest.
cd "$(dirname "$0")/../.." || exit 1
OUT=benchmarks/2026-12-17-ch4-evidence-t10

step() {
  local name=$1; shift
  local start=$(date +%s)
  echo "\$ $*" > "$OUT/$name.txt"
  "$@" >> "$OUT/$name.txt" 2>&1
  local code=$?
  echo "exit=$code seconds=$(( $(date +%s) - start ))" >> "$OUT/$name.txt"
  echo "$name exit=$code" >> "$OUT/e2-summary.txt"
}

: > "$OUT/e2-summary.txt"
step compile          pnpm run compile
step tests-blockchain pnpm run test:blockchain
step jest-clear-cache pnpm --filter backend exec jest --clearCache
step tests-backend    pnpm run test:backend
step tests-frontend   pnpm --filter frontend run test
step build-backend    pnpm --filter backend run build
step build-frontend   pnpm --filter frontend run build
step lint-root        pnpm run lint
step lint-frontend    pnpm --filter frontend run lint
echo "done" >> "$OUT/e2-summary.txt"
