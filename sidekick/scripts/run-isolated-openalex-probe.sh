#!/bin/bash
# Run on Andrew's Mac after explicit free-tier approval. This script cannot
# deploy any Worker except the already verified disposable research fixture.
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
  *) echo 'STOP: Node 24 was not found.'; exit 1 ;;
esac
unset CLOUDFLARE_API_TOKEN CLOUDFLARE_API_KEY CLOUDFLARE_EMAIL
unset CF_API_TOKEN CF_API_KEY CF_EMAIL CLOUDFLARE_ACCOUNT_ID CF_ACCOUNT_ID
export WRANGLER_SEND_METRICS=false
state="$HOME/.physiosidekick-qa-50836b4"
prior="$(cat "$state/fixture-path")"
case "$prior" in
  "$state"/sidekick-research-qa-*) ;;
  *) echo 'STOP: Existing disposable QA folder not recognised.'; exit 1 ;;
esac
run="$(mktemp -d "$state/openalex-fixed.XXXXXX")"
route_attempted=0
secret_file="$run/temporary-secrets.json"
wr() { npx --yes wrangler@4.169.1 "$@"; }
http_status() {
  curl -s --max-time 5 -o /dev/null -w '%{http_code}' "$origin/api/workspace"
}
cleanup() {
  exit_code=$?
  trap - EXIT
  rm -f "$secret_file"
  if [ "$route_attempted" = 1 ]; then
    if wr deploy --config "$run/provider-offline.json" --secrets-file "$run/secrets.json" >/dev/null 2>&1; then
      for count in 1 2 3 4 5 6 7 8; do
        code="$(http_status)" || code=000
        if [ "$code" = 404 ]; then echo 'QA route verified offline.'; exit "$exit_code"; fi
        sleep 5
      done
      echo 'STOP: No-route config deployed; HTTP removal did not confirm.'
    else
      echo 'STOP: No-route deployment failed.'
    fi
    exit 1
  fi
  exit "$exit_code"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

npm ci --no-audit --no-fund
npm run build
npm run build:preview
cp "$prior/fixture.json" "$prior/dark.json" "$prior/secrets.json" "$run/"
chmod 600 "$run"/*.json
node scripts/prepare-research-cloudflare-qa.mjs provider-config "$run"
origin="$(node - "$run" <<'NODE'
const fs=require('node:fs'), assert=require('node:assert/strict'), dir=process.argv[2];
const read=file=>JSON.parse(fs.readFileSync(dir+'/'+file,'utf8'));
const f=read('fixture.json'), on=read('provider-probe.json'), off=read('provider-offline.json');
assert.match(f.name,/^physiosidekick-research-qa-[a-f0-9]{16}$/);
assert.equal(off.account_id,'671951196d158c64338d275cbf853653');
assert.equal(off.name,f.name);
assert.equal(off.d1_databases[0].database_name,f.name+'-db');
assert.ok(!off.route&&!off.routes?.length&&!off.triggers);
assert.equal(off.workers_dev,false);
assert.equal(off.preview_urls,false);
assert.equal(off.observability.enabled,false);
for(const k of ['OPENALEX_PILOT','DOI_WORKSPACE','PLUS_BILLING_ENABLED','PLUS_MERCHANT_READY']) assert.equal(off.vars[k],'false');
assert.deepEqual(on,{...off,workers_dev:true,vars:{...off.vars,OPENALEX_PILOT:'true',OPENALEX_REQUIRE_KEY:'true'}});
process.stdout.write('https://'+f.name+'.theconfidentphysio.workers.dev');
NODE
)"
if [ "$origin" != "$(cat "$prior/verified-origin")" ] || [ "$(http_status)" != 404 ]; then
  echo 'STOP: Expected exact disposable QA route already offline.'
  exit 1
fi
if [ -e "$prior/openalex-upstream-auth-diagnostic-once" ]; then
  echo 'STOP: The fixed hosted probe was already attempted.'
  exit 1
fi

printf 'Paste your existing free OpenAlex key here (hidden), then press Enter: ' >/dev/tty
IFS= read -rs oa_key </dev/tty
printf '\n' >/dev/tty
printf '%s' "$oa_key" | node -e '
  const fs=require("node:fs"), dir=process.argv[1], key=fs.readFileSync(0,"utf8");
  if(key.trim()!==key||!/^[A-Za-z0-9._~+/-]{16,256}={0,2}$/.test(key)){
    console.error("STOP: Key was empty or malformed.");process.exit(1);
  }
  const gate=JSON.parse(fs.readFileSync(dir+"/secrets.json","utf8"));
  fs.writeFileSync(dir+"/temporary-secrets.json",
    JSON.stringify({...gate,OPENALEX_API_KEY:key}),{mode:0o600,flag:"wx"});
' "$run"
unset oa_key
printf '' | pbcopy
if ! mkdir "$prior/openalex-upstream-auth-diagnostic-once"; then
  echo 'STOP: The fixed hosted probe was already attempted.'
  exit 1
fi
route_attempted=1
if ! wr deploy --config "$run/provider-probe.json" --secrets-file "$secret_file" >/dev/null 2>&1; then
  echo 'STOP: Disposable Worker upload failed.'
  exit 1
fi
rm -f "$secret_file"
ready=0
for count in 1 2 3 4 5 6 7 8; do
  code="$(http_status)" || code=000
  case "$code" in
    401) ready=1; break ;;
    404|000) sleep 5 ;;
    *) echo "STOP: Unexpected signed-out QA HTTP status: $code."; exit 1 ;;
  esac
done
if [ "$ready" = 0 ]; then echo 'STOP: QA password gate did not become ready.'; exit 1; fi
node scripts/check-research-cloudflare-qa.mjs "$run" "$origin" provider
