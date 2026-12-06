#!/usr/bin/env bash
# One new fictional transition, no main writes. Reuse only the previously pinned candidate pass.
set +x
set -euo pipefail
umask 077
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
[[ "$(node -v 2>/dev/null)" == v24.22.3 && -z "$(git status --porcelain)" ]] ||
  { echo 'STOP: Use Node 24.22.3 and the clean reviewed checkout.'; exit 1; }
[[ "$#" -eq 1 && "$1" == /* && ! -e "$1" && ! -L "$1" ]] ||
  { echo 'STOP: Use one new absolute work path.'; exit 1; }
unset CLOUDFLARE_API_TOKEN CLOUDFLARE_API_KEY CF_API_TOKEN CF_API_KEY
prior="$(node --input-type=module <<'JS'
import {homedir} from 'node:os';
import {join} from 'node:path';
import {readdir,lstat,readFile} from 'node:fs/promises';
import {checkPriorFullBaselineRun} from './scripts/full-baseline-rollback-guard.mjs';
const matches=[];
const home=homedir();
for(const x of await readdir(home,{withFileTypes:true})){
 if(!x.isDirectory()||!/^psk-baseline-qa\.[A-Za-z0-9]+$/.test(x.name))continue;
 const run=join(home,x.name,'run'),hosted=join(run,'hosted'),file=join(hosted,'redacted-result.json');
 try{
  if(!(await lstat(run)).isDirectory()||!(await lstat(hosted)).isDirectory())continue;
  const stat=await lstat(file);
  if(!stat.isFile()||stat.size>8192)continue;
  checkPriorFullBaselineRun(JSON.parse(await readFile(file,'utf8')));
  matches.push(run);
 }catch{}
}
if(matches.length!==1)process.exitCode=1;
else console.log(matches[0]);
JS
)" || { echo 'STOP: The exact earlier sanitised QA receipt was not found uniquely. Nothing hosted.'; exit 1; }
assets="$prior/package/full-assets"
node scripts/check-historical-asset-provenance.mjs --fallback-tree "$assets"
npm ci --no-audit --no-fund
npm run build
npm run build:preview
node scripts/verify-private-beta-candidate.mjs --protected-hosted-qa
read -r -p 'Type DISPOSABLE ROLLBACK ONLY to approve one fresh fictional Worker and D1: ' approval </dev/tty
[[ "$approval" == 'DISPOSABLE ROLLBACK ONLY' ]] || { echo 'STOP: Approval not entered. No Cloudflare changes.'; exit 1; }
read -r -s -p 'Temporary Project Sherlock Cloudflare token (hidden): ' CLOUDFLARE_API_TOKEN </dev/tty
printf '\n'
[[ -n "$CLOUDFLARE_API_TOKEN" ]] || { echo 'STOP: No token entered.'; exit 1; }
export CLOUDFLARE_API_TOKEN
trap 'unset CLOUDFLARE_API_TOKEN' EXIT
node scripts/run-mac-private-beta-hosted.mjs --verify-one-full-asset-rollback "$1" "$assets" "$prior/hosted/redacted-result.json" </dev/tty
