#!/usr/bin/env bash
# Both stages, one after the other: they share the machine, so they never overlap.   W=<copy> bash run-all.sh
cd "$(dirname "$0")" || exit 1
for stage in ${STAGES:-sepolia hardhat}; do bash run-city.sh $stage || echo "STAGE $stage FAILED"; done
echo "ALL STAGES FINISHED $(date +%T)"
