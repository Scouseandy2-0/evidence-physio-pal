#!/bin/bash
# FUTURE USE ONLY: owner-approved read-only preflight, separately from Git upload.
set +x
set -euo pipefail
umask 077
fail(){ printf '%s\n' 'STOP: local launch guard; no login or retry. Share no credentials.' >&2; exit 1; }
[ "$#" -eq 1 ] && [ "$1" = --approved-read-only ] || fail
root=$(cd -- "$(dirname -- "$0")" && pwd)
script="$root/r6-cloudflare-readonly-preflight.mjs"
command -v node >/dev/null || fail
[ -f "$script" ] || fail
actual=$(shasum -a 256 "$script"); actual=${actual%% *}
[ "$actual" = 2cc10894a2d5c35da509072e4a5585a78ef3cfb3f0660dfc455cd52990ed9c22 ] || fail
# Offline package/source check only, before asking for any approved credential.
node --input-type=module - "$script" <<'LOCAL_PIN_CHECK' || fail
try {
  const {pathToFileURL}=await import('node:url');
  const {verifyCachedWrangler}=await import(pathToFileURL(process.argv[2]).href);
  verifyCachedWrangler();
} catch { process.exitCode=1; }
LOCAL_PIN_CHECK
# Reject pre-existing private launcher inputs; never silently replace them.
[ "${PSK_R6_WORKER_READ_TOKEN+x}" != x ] && [ "${PSK_R6_D1_READ_TOKEN+x}" != x ] || fail
[ -t 0 ] || fail
trap 'unset PSK_R6_WORKER_READ_TOKEN PSK_R6_D1_READ_TOKEN' EXIT
printf '%s' 'Existing approved exact-Worker read token (hidden): ' >&2
IFS= read -r -s PSK_R6_WORKER_READ_TOKEN || fail
printf '\n%s' 'Existing approved account D1 Read token (hidden): ' >&2
IFS= read -r -s PSK_R6_D1_READ_TOKEN || fail
printf '\n' >&2
export PSK_R6_WORKER_READ_TOKEN PSK_R6_D1_READ_TOKEN
node "$script" --approved-read-only --credential-mode=product-tokens
