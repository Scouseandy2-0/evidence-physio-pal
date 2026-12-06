#!/usr/bin/env bash
# Run only after the pinned checkout has been verified. The bearer token
# enters the host process privately and is never passed as an argument.
set +x
set -euo pipefail
umask 077
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
[[ "$(node -v 2>/dev/null)" == v24.22.3 ]] ||
  { echo 'STOP: Use the Node 24.22.3 window.'; exit 1; }
unset CLOUDFLARE_API_TOKEN
if [[ -d node_modules && ! -L node_modules && -f dist-preview/server/index.js ]]; then
  bash scripts/prepare-mac-private-beta.sh --verify-acceptance
else
  bash scripts/prepare-mac-private-beta.sh --build-acceptance
fi
run="${PWD%/sidekick}/../acceptance-session"
[[ ! -e "$run" ]] ||
  { echo 'STOP: An acceptance session already has a receipt here. Do not rerun until it is reconciled.'; exit 1; }
read -r -s -p 'Temporary Project Sherlock Cloudflare token (hidden), then Enter: ' CLOUDFLARE_API_TOKEN </dev/tty
printf '\n'
[[ -n "$CLOUDFLARE_API_TOKEN" ]] || { echo 'STOP: No token entered.'; exit 1; }
export CLOUDFLARE_API_TOKEN
trap 'unset CLOUDFLARE_API_TOKEN' EXIT
node scripts/run-mac-private-beta-hosted.mjs --accept-one-private-worker-and-d1 "$run" </dev/tty
