#!/bin/bash
# Use the owner's existing Wrangler login. No deploy, promotion or mutation.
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
unset CLOUDFLARE_API_TOKEN CLOUDFLARE_API_KEY CLOUDFLARE_EMAIL CF_API_TOKEN CF_API_KEY CF_EMAIL CLOUDFLARE_ACCOUNT_ID CF_ACCOUNT_ID
export CLOUDFLARE_ACCOUNT_ID='671951196d158c64338d275cbf853653' WRANGLER_SEND_METRICS=false PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
if ! npx --yes wrangler@4.169.1 deployments status --name physiosidekick-preview --json >"$work/deployment.json"; then
 echo 'STOP: Could not read the Cloudflare deployment.'
 exit 1
fi
if ! npm install --prefix "$work" --no-audit --no-fund --ignore-scripts playwright-core@1.58.2 >/dev/null; then
 echo 'STOP: Could not prepare the local Chrome check.'
 exit 1
fi
node scripts/check-main-preview-assets.mjs "$work" "$work/deployment.json"
if ! npx --yes wrangler@4.169.1 deployments status --name physiosidekick-preview --json >"$work/after.json"; then
 echo 'STOP: Could not recheck the live Cloudflare deployment.'
 exit 1
fi
node --input-type=module - "$work" <<'NODE'
import {readFileSync} from 'node:fs';
import {verifiedDeployment} from './scripts/check-main-preview-assets.mjs';
const dir=process.argv[2], read=file=>JSON.parse(readFileSync(dir+'/'+file,'utf8'));
try{
 const before=read('deployment.json'),after=read('after.json');
 if (verifiedDeployment(before)!==verifiedDeployment(after)||before.id!==after.id) throw Error();
 console.log('MAIN PREVIEW: c70efc94 at 100%; 10/10 signed-in asset hashes matched. Nothing deployed.');
}catch{
 console.error('STOP: Cloudflare deployment changed or could not be confirmed.');
 process.exit(1);
}
NODE
