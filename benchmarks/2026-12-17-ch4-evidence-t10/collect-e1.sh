#!/usr/bin/env bash
# E1: installed versions (not the ^ ranges of package.json) and the machine.
# Run from the repo root: bash benchmarks/2026-12-17-ch4-evidence-t10/collect-e1.sh
cd "$(git rev-parse --show-toplevel)" || exit 1

v() { # v <package dir> <module>: version of the copy that package actually resolves
  (cd "$1" && node -p "require('./node_modules/$2/package.json').version" 2>/dev/null) || echo "?"
}

echo "commit        $(git rev-parse HEAD) ($(git rev-parse --abbrev-ref HEAD))"
echo "collected     $(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo
echo "## toolchain"
echo "node          $(node --version)"
echo "pnpm          $(pnpm --version)"
echo "circom        $(circom --version 2>&1)"
echo
echo "## blockchain/"
echo "snarkjs       $(v blockchain snarkjs)"
echo "circomlib     $(v blockchain circomlib)"
echo "circomlibjs   $(v blockchain circomlibjs)"
echo "hardhat       $(v blockchain hardhat)"
echo "openzeppelin  $(v blockchain @openzeppelin/contracts)"
echo "typescript    $(v blockchain typescript)"
grep -nE "version: '|evmVersion|runs:" blockchain/hardhat.config.ts | sed 's/^/hardhat.config.ts:/'
echo
echo "## web-app/backend/"
echo "@nestjs/core      $(v web-app/backend @nestjs/core)"
echo "@nestjs/throttler $(v web-app/backend @nestjs/throttler)"
echo "@nestjs/swagger   $(v web-app/backend @nestjs/swagger)"
echo "prisma (CLI)      $(v web-app/backend prisma)"
echo "@prisma/client    $(v web-app/backend @prisma/client)"
echo "@prisma/adapter-pg $(v web-app/backend @prisma/adapter-pg)"
echo "ethers            $(v web-app/backend ethers)"
echo "pdf-lib           $(v web-app/backend pdf-lib)"
echo "jest              $(v web-app/backend jest)"
echo "archiver          $(v web-app/backend archiver)"
echo "qrcode            $(v web-app/backend qrcode)"
echo "postgres image    $(grep -E 'image:' docker-compose.yml | awk '{print $2}')"
echo
echo "## web-app/frontend/"
echo "next          $(v web-app/frontend next)"
echo "react         $(v web-app/frontend react)"
echo "wagmi         $(v web-app/frontend wagmi)"
echo "viem          $(v web-app/frontend viem)"
echo "rainbowkit    $(v web-app/frontend @rainbow-me/rainbowkit)"
echo "snarkjs       $(v web-app/frontend snarkjs)"
echo "vitest        $(v web-app/frontend vitest)"
echo "@peculiar/x509 $(v web-app/frontend @peculiar/x509)"
echo
echo "## machine"
echo "cpu           $(grep -m1 'model name' /proc/cpuinfo | cut -d: -f2 | sed 's/^ //')"
echo "logical cpus  $(nproc)"
echo "memory        $(grep MemTotal /proc/meminfo | awk '{print $2, $3}')"
echo "kernel        $(uname -sr)"
