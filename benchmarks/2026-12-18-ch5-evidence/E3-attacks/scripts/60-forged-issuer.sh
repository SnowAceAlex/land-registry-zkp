#!/usr/bin/env bash
# Impostor office: a root CA and an issuer certificate with the SAME names as the real ones, then a receipt that carries it.
cd "$(dirname "$0")/../../../.." || exit 1
. benchmarks/2026-12-18-ch5-evidence/E3-attacks/scripts/lib.sh
F=$W/fake; mkdir -p $F; cp web-app/backend/certs/issuer.cert.pem $F/real.pem
export MSYS_NO_PATHCONV=1
fw=$(win $F)
node -e "
const {X509Certificate,sign}=require('crypto');const {execFileSync}=require('child_process');const fs=require('fs');const F=process.argv[1]+'/';
const ssl=(...a)=>execFileSync('openssl',a,{stdio:['ignore','ignore','ignore']});
const dn=(s)=>'/'+s.split('\n').join('/');
const real=new X509Certificate(fs.readFileSync(F+'real.pem'));
ssl('req','-x509','-newkey','rsa:2048','-nodes','-sha256','-keyout',F+'ca.key','-out',F+'ca.pem','-days','30','-subj',dn(real.issuer),'-addext','basicConstraints=critical,CA:TRUE');
ssl('req','-newkey','rsa:2048','-nodes','-keyout',F+'leaf.key','-out',F+'leaf.csr','-subj',dn(real.subject));
ssl('x509','-req','-in',F+'leaf.csr','-CA',F+'ca.pem','-CAkey',F+'ca.key','-CAcreateserial','-sha256','-days','30','-out',F+'leaf.pem');
const r=JSON.parse(fs.readFileSync(process.argv[2]));const fake=fs.readFileSync(F+'leaf.pem','utf8');
const c=r.issuer.IssuerCertificateChain; r.issuer.IssuerCertificateChain=Array.isArray(c)?[fake]:fake;
r.issuer.ethereumAccountSignature=sign('sha256',Buffer.from(r.issuer.ethereumAccount),fs.readFileSync(F+'leaf.key')).toString('base64');
fs.writeFileSync(F+'receipt.json',JSON.stringify(r));
const f=new X509Certificate(fake);console.log('same subject as the real certificate:',f.subject===real.subject,'| same issuer name:',f.issuer===real.issuer,'| O =',f.subject.split('\n').find(x=>x.startsWith('O=')));
" "$fw" "$(win $W/r1/226/receipt.json)"
unset MSYS_NO_PATHCONV
cases one "$(win $W/r1/226)" "$(win $W/t)" g
# The receipt's publishing transaction belongs to the first local chain (restarted since), so that line fails in both runs.
echo "--- command-line check of the forged receipt"; pnpm --filter blockchain run receipt:verify "$fw\\receipt.json" 2>&1 | grep -E "^ *(OK|FAIL)" | cut -c1-220
echo "--- page, issuer audit tab, real proof + genuine receipt"; pages verify "$(win $W/t/g.json)" "$(win $W/r1/226/receipt.json)" | grep -vE '^$' | head -60
echo "--- page, issuer audit tab, real proof + forged receipt"; pages verify "$(win $W/t/g.json)" "$fw\\receipt.json" | grep -vE '^$' | head -60
