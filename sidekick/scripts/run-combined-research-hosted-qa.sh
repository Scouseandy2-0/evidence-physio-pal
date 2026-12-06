#!/bin/bash
# Owner's Mac, existing disposable QA Worker and newly created throwaway D1 only.
set +x
set -euo pipefail
umask 077
mode="${1:-}"
if [ "$#" -gt 1 ] || { [ -n "$mode" ] && [ "$mode" != '--launch-review' ]; }; then
  echo 'STOP: Use only the optional --launch-review switch.'; exit 1
fi
cd "$(dirname "$0")/.."
if command -v brew >/dev/null 2>&1; then
  node24="$(brew --prefix node@24 2>/dev/null || true)"
  if [ -n "$node24" ] && [ -x "$node24/bin/node" ]; then export PATH="$node24/bin:$PATH"; fi
fi
case "$(node --version 2>/dev/null || true)" in
  v24.*) ;;
  *) echo 'STOP: Node 24 not found.'; exit 1 ;;
esac
unset CLOUDFLARE_API_TOKEN CLOUDFLARE_API_KEY CLOUDFLARE_EMAIL
unset CF_API_TOKEN CF_API_KEY CF_EMAIL CLOUDFLARE_ACCOUNT_ID CF_ACCOUNT_ID
export WRANGLER_SEND_METRICS=false
state="$HOME/.physiosidekick-qa-50836b4"
fixture="$(cat "$state/fixture-path")"
case "$fixture" in "$state"/sidekick-research-qa-*) ;; *) echo 'STOP: Unexpected QA folder.';exit 1;; esac
temp="$(mktemp -d "$state/combined-stage.XXXXXX")"
work="$temp/probe"
route_attempted=0
database_id=
database_name=
lock="$state/.combined-qa.lock"
if ! mkdir "$lock"; then echo 'STOP: A combined QA run is already locked.'; exit 1; fi
export WRANGLER_LOG_PATH="$temp/wrangler.log"
wr() { npx --yes wrangler@4.169.1 "$@"; }
check_incumbent() {
  [ "$mode" != '--launch-review' ] && return 0
  CLOUDFLARE_ACCOUNT_ID=671951196d158c64338d275cbf853653 wr deployments status --name physiosidekick-preview --json 2>/dev/null |
    node --input-type=module -e '
      import {readFileSync} from "node:fs";
      try {
        const v=JSON.parse(readFileSync(0,"utf8")).versions;
        if(!Array.isArray(v)||v.length!==1||v[0].version_id!=="49165ebf-543b-4a10-be51-1a5bab44eb19"||v[0].percentage!==100)throw Error();
      } catch { process.exitCode=1; }'
}
route_status() { curl -s --max-time 8 -o /dev/null -w '%{http_code}' "$origin/api/workspace"; }
cleanup(){
  rc=$?
  trap - EXIT
  if [ "$route_attempted" = 1 ]; then
    if wr deploy --config "$work/off.json" --secrets-file "$fixture/secrets.json" >/dev/null 2>&1; then
      offline=0
      for attempt in 1 2 3 4 5 6 7 8; do
        code="$(route_status)" || code=000
        if [ "$code" = 404 ]; then offline=1;break;fi
        sleep 5
      done
      if [ "$offline" = 1 ]; then
        echo 'COMBINED QA ROUTE OFFLINE (HTTP 404).'
      else
        echo 'STOP: No-route configuration deployed, but HTTP 404 not confirmed.'
        rc=1
      fi
    else
      echo 'STOP: Could not take disposable QA route offline.'
      rc=1
    fi
  fi
  if [ -n "$database_id" ]; then
    if [ "$route_attempted" = 0 ] || [ "${offline:-0}" = 1 ]; then
      if database_identity "$database_name" "$database_id" >/dev/null \
        && wr d1 delete "$database_name" --config "$work/off.json" --skip-confirmation >/dev/null 2>&1 \
        && database_absent "$database_name" "$database_id"; then
        echo 'TEMPORARY QA DATABASE REMOVED. Original QA database unchanged.'
      else
        echo "STOP: Temporary QA database cleanup unverified: $database_name"
        rc=1
      fi
    else
      echo "STOP: Retained temporary QA database while route status is uncertain: $database_name"
      rc=1
    fi
  elif [ -n "$database_name" ]; then
    echo "STOP: Review whether this temporary QA database exists: $database_name"
  fi
  rm -f "$work/credentials.json" "$work/seed.sql" "$work/secrets.json" "$work/fixture-receipt.json" "$work/schema-and-seed.sql" "$temp/wrangler.log"
  if [ "$mode" = '--launch-review' ]; then
    if check_incumbent; then
      echo 'MAIN PREVIEW UNCHANGED: 49165ebf at 100%.'
    else
      echo 'STOP: Could not confirm incumbent unchanged from this Mac.'
      rc=1
    fi
  fi
  rmdir "$lock" || rc=1
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

npm ci --no-audit --no-fund
if ! check_incumbent; then echo 'STOP: Protected incumbent did not match. Nothing deployed.';exit 1;fi
if [ "$mode" = '--launch-review' ]; then
  node scripts/prepare-combined-research-hosted-qa.mjs "$fixture" "$work" "$mode"
else
  node scripts/prepare-combined-research-hosted-qa.mjs "$fixture" "$work"
fi
origin="$(cat "$fixture/verified-origin")"
if [ "$(route_status)" != 404 ]; then echo 'STOP: Existing QA route is not confirmed offline.';exit 1;fi

# Insist upload preserves the exact candidate as its separate module.
if ! wr deploy --dry-run --config "$work/on.json" --outdir "$work/dry-run" >"$work/package.log" 2>&1; then
 echo 'STOP: Local unbundled upload preflight failed.'
 exit 1
fi
node - "$work" <<'NODE'
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const w=process.argv[2], f=JSON.parse(fs.readFileSync(w+'/fixture-receipt.json'));
const u=fs.readFileSync(w+'/dry-run/candidate.mjs');
assert.equal(crypto.createHash('sha256').update(u).digest('hex'),f.sourceSha,'Dry run did not preserve candidate bytes');
console.log('Wrangler dry run preserved the exact candidate module.');
NODE

# Read only names and IDs; never import an existing database.
wr d1 list --json --config "$work/off.json" | node -e '
const fs=require("node:fs"),d=JSON.parse(fs.readFileSync(0,"utf8"));
const f=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));
if(!Array.isArray(d)||d.filter(x=>x.name===f.database&&x.uuid===f.databaseId).length!==1){
 console.error("STOP: Disposable D1 identity was not confirmed."); process.exit(1);
}' "$work/fixture-receipt.json"
wr secret list --format json --config "$work/off.json" | node -e '
const rows=JSON.parse(require("node:fs").readFileSync(0,"utf8"));
if(!Array.isArray(rows)||rows.some(x=>/OPENALEX|STRIPE|RESEND/.test(x.name))){
 console.error("STOP: Could not confirm there are no research, billing or email provider credentials on QA."); process.exit(1);
}'
# The previous hosted run used the hard-pinned fictional owner ID. Use fresh D1
# rather than replace that record or touch the earlier QA database.
database_list(){ wr d1 list --json --config "$work/off.json" 2>/dev/null; }
database_identity(){
  database_list | node -e '
  const d=JSON.parse(require("node:fs").readFileSync(0,"utf8"));
  const [name,expected]=process.argv.slice(1);
  const hits=Array.isArray(d)?d.filter(x=>x.name===name):[];
  if(hits.length!==1||!/^[a-f0-9-]{36}$/.test(hits[0].uuid)||expected&&hits[0].uuid!==expected)process.exit(1);
  console.log(hits[0].uuid);' "$@"
}
database_absent(){
  database_list | node -e 'const d=JSON.parse(require("node:fs").readFileSync(0,"utf8"));if(!Array.isArray(d)||d.some(x=>x.name===process.argv[1]||x.uuid===process.argv[2]))process.exit(1)' "$@"
}
new_name="physiosidekick-runtime-qa-$(node -p "require('node:crypto').randomBytes(8).toString('hex')")"
if ! database_list | node -e '
const d=JSON.parse(require("node:fs").readFileSync(0,"utf8"));
if (!Array.isArray(d)||d.length>=10||d.some(x=>x.name===process.argv[1]))process.exit(1);' "$new_name"; then
  echo 'STOP: No verified spare D1 slot within the Free plan limit.'; exit 1
fi
database_name="$new_name"
if ! wr d1 create "$database_name" --config "$work/off.json" --update-config=false >/dev/null 2>&1; then
  echo 'STOP: Could not create the temporary QA database.'; exit 1
fi
if ! database_id="$(database_identity "$database_name")"; then
  echo 'STOP: Temporary database identity could not be verified.'; exit 1
fi
node scripts/configure-combined-research-runtime-recheck.mjs "$work" "$database_name" "$database_id"
if ! wr d1 execute DB --remote --config "$work/runtime-on.json" --file "$work/schema-and-seed.sql" --yes >/dev/null 2>&1; then
  echo 'STOP: Temporary QA schema or fictional seed failed. Main preview unchanged.'
  exit 1
fi
rm -f "$work/seed.sql" "$work/schema-and-seed.sql"

route_attempted=1
if ! wr deploy --config "$work/runtime-on.json" --secrets-file "$work/secrets.json" >/dev/null 2>&1; then
 echo 'STOP: Protected disposable combined package could not be deployed.'
 exit 1
fi
ready=0
for attempt in 1 2 3 4 5 6 7 8; do
 code="$(route_status)" || code=000
 case "$code" in
  401) ready=1;break;;
  404|000) sleep 5;;
  *) echo "STOP: Unexpected signed-out response HTTP $code.";exit 1;;
 esac
done
if [ "$ready" != 1 ]; then echo 'STOP: Protected QA route did not become ready.';exit 1;fi
# Read the active QA version back from Cloudflare; local config is not enough.
if ! version="$(wr deployments status --config "$work/runtime-on.json" --json 2>/dev/null | node --input-type=module -e '
import {readFileSync} from "node:fs";
try{
 const rows=JSON.parse(readFileSync(0,"utf8")).versions;
 if(rows.length!==1||rows[0].percentage!==100||!(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(rows[0].version_id)))throw Error();
 console.log(rows[0].version_id);
}catch{process.exitCode=1;}
')"; then echo 'STOP: Active disposable QA version was not confirmed.'; exit 1; fi
if ! wr versions view "$version" --config "$work/runtime-on.json" --json 2>/dev/null |
 node --input-type=module -e '
 import {readFileSync} from "node:fs";
 try{
  const payload=JSON.parse(readFileSync(0,"utf8")), data=payload.result??payload, r=data.resources?.script_runtime;
  if(data.id!==process.argv[1]||String(r?.compatibility_date).slice(0,10)!=="2026-11-30"||(r.compatibility_flags??[]).length!==0)throw Error();
 }catch{process.exitCode=1;}' "$version"
then echo 'STOP: Disposable QA runtime differs from the approved settings or could not be read.'; exit 1; fi
echo 'HOSTED QA RUNTIME MATCHED: 2026-11-30, no compatibility flags.'
node scripts/check-combined-research-hosted-qa.mjs "$work"
