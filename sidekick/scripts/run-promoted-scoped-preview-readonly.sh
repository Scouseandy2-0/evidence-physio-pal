#!/bin/bash
# Read-only verification. Approval and the deployment are separate steps.
set +x
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
case "$(node --version 2>/dev/null || true)" in
 v24.*) ;;
 *) echo 'STOP: Node 24 not found.'; exit 1 ;;
esac
export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 WRANGLER_SEND_METRICS=false
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
if ! npm install --prefix "$work" --no-audit --no-fund --ignore-scripts playwright-core@1.58.2 >/dev/null; then
 echo 'STOP: Could not prepare the local Chrome check.'
 exit 1
fi
node scripts/verify-promoted-scoped-preview.mjs "$work" "$@"
