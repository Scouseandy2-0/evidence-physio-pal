#!/bin/bash
# On the owner's Mac. Default is read-only. Optional deletion is one secret
# name on the exact disposable research Worker, never a Worker or D1 database.
set +x
set -euo pipefail
umask 077
mode="${1:---check}"
case "$mode" in --check|--remove-openalex-key) ;; *) echo 'STOP: Unknown operation.'; exit 1;; esac
if command -v brew >/dev/null 2>&1; then
  node24="$(brew --prefix node@24 2>/dev/null || true)"
  if [ -n "$node24" ] && [ -x "$node24/bin/node" ]; then export PATH="$node24/bin:$PATH"; fi
fi
state="$HOME/.physiosidekick-qa-50836b4"
fixture="$(cat "$state/fixture-path")"
case "$fixture" in "$state"/sidekick-research-qa-*) ;; *) echo 'STOP: Unknown fixture folder.';exit 1;; esac
origin="$(cat "$fixture/verified-origin")"
worker="$(node - "$fixture" "$origin" <<'NODE'
const fs=require('node:fs'), assert=require('node:assert/strict');
const [dir,origin]=process.argv.slice(2), read=f=>JSON.parse(fs.readFileSync(dir+'/'+f,'utf8'));
const f=read('fixture.json'), c=read('dark.json');
assert.match(f.name,/^physiosidekick-research-qa-[a-f0-9]{16}$/);
assert.equal(origin,'https://'+f.name+'.theconfidentphysio.workers.dev');
assert.equal(c.name,f.name);
assert.equal(c.account_id,'671951196d158c64338d275cbf853653');
assert.equal(c.workers_dev,false);
assert.equal(c.preview_urls,false);
assert.ok(!c.route&&!c.routes?.length&&!c.triggers);
assert.equal(c.d1_databases[0].database_name,f.name+'-db');
for(const k of ['DOI_WORKSPACE','OPENALEX_PILOT','PLUS_BILLING_ENABLED','PLUS_MERCHANT_READY'])assert.equal(c.vars[k],'false');
process.stdout.write(f.name);
NODE
)"
unset CLOUDFLARE_API_TOKEN CLOUDFLARE_API_KEY CLOUDFLARE_EMAIL
unset CF_API_TOKEN CF_API_KEY CF_EMAIL CLOUDFLARE_ACCOUNT_ID CF_ACCOUNT_ID
export WRANGLER_SEND_METRICS=false
wr() { npx --yes wrangler@4.169.1 "$@"; }
route_status() { curl -s --max-time 8 -o /dev/null -w '%{http_code}' "$origin/api/workspace"; }
read_binding() {
  wr secret list --name "$worker" --config "$fixture/dark.json" --format json | node -e '
  const rows=JSON.parse(require("node:fs").readFileSync(0,"utf8"));
  if(!Array.isArray(rows)||rows.some(r=>typeof r.name!=="string"))throw Error("Unverified secret list");
  process.stdout.write(rows.some(r=>r.name==="OPENALEX_API_KEY")?"present":"absent");'
}
if [ "$(route_status)" != 404 ]; then echo 'STOP: QA route is not confirmed offline.'; exit 1; fi
binding="$(read_binding)"
if [ "$mode" = --remove-openalex-key ] && [ "$binding" = present ]; then
  wr secret delete OPENALEX_API_KEY --name "$worker" --config "$fixture/dark.json" </dev/tty
  binding="$(read_binding)"
  if [ "$binding" != absent ]; then echo 'STOP: QA binding removal was not confirmed.'; exit 1; fi
fi
if [ "$(route_status)" != 404 ]; then echo 'STOP: QA route is not confirmed offline.'; exit 1; fi
echo "QA route offline (HTTP 404); OpenAlex secret on latest QA version: $binding."
echo 'No Worker or database deleted. Main preview was not targeted.'
