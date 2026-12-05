#!/bin/bash
# Owner's Mac, existing verified disposable QA only. No main preview mutation.
set +x
set -euo pipefail
umask 077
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
wr() { npx --yes wrangler@4.169.1 "$@"; }
route_status() { curl -s --max-time 8 -o /dev/null -w '%{http_code}' "$origin/api/workspace"; }
cleanup(){
  rc=$?
  trap - EXIT
  if [ "$route_attempted" = 1 ]; then
    if wr deploy --config "$work/off.json" --secrets-file "$work/secrets.json" >/dev/null 2>&1; then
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
  rm -f "$work/credentials.json" "$work/seed.sql" "$work/secrets.json" "$work/fixture-receipt.json"
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

npm ci --no-audit --no-fund
node scripts/prepare-combined-research-hosted-qa.mjs "$fixture" "$work"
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
if(!Array.isArray(rows)||rows.some(x=>x.name==="OPENALEX_API_KEY")){
 console.error("STOP: Could not confirm there is no OpenAlex credential on QA."); process.exit(1);
}'
# Fail rather than touch an existing account or workspace with this ID.
wr d1 execute DB --remote --json --config "$work/off.json" --command \
 "SELECT ((SELECT COUNT(*) FROM accounts WHERE id='preview-owner')+(SELECT COUNT(*) FROM workspaces WHERE owner_id='preview-owner')) AS collisions" |
 node -e 'const d=JSON.parse(require("node:fs").readFileSync(0,"utf8"));if(d?.[0]?.results?.[0]?.collisions!==0){console.error("STOP: QA synthetic owner already exists or preflight unavailable.");process.exit(1);}'
if ! wr d1 execute DB --remote --config "$work/off.json" --file "$work/seed.sql" --yes >/dev/null 2>&1; then
 echo 'STOP: Fictional QA fixture setup failed. Nothing deployed.'
 exit 1
fi
rm -f "$work/seed.sql"

route_attempted=1
if ! wr deploy --config "$work/on.json" --secrets-file "$work/secrets.json" >/dev/null 2>&1; then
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
node scripts/check-combined-research-hosted-qa.mjs "$work"
