#!/usr/bin/env bash
# Local operator rehearsal only. This script contains no Wrangler or Stripe call.
set -euo pipefail
umask 077
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
fail() { printf 'STOP: %s\n' "$1" >&2; exit 1; }
[[ "$(node -v 2>/dev/null)" == v24.22.3 ]] || fail 'Use Node 24.22.3.'
case "${1:-}" in
  --build)
    [[ "$#" == 1 ]] || fail 'Expected --build only.'
    [[ -z "$(git status --porcelain --untracked-files=normal)" ]] || fail 'Use a clean Git checkout.'
    [[ ! -e node_modules && ! -L node_modules ]] || fail 'Use a new checkout without node_modules.'
    npm ci --no-audit --no-fund
    npm run check
    npm run build
    npm run build:preview
    node scripts/verify-private-beta-candidate.mjs --hosted-preflight
    node scripts/check-private-beta-local-fixture.mjs
    node scripts/check-built-preview.mjs
    printf '%s\n' 'LOCAL PREFLIGHT PASSED. Nothing hosted, deployed or billed.'
    ;;
  --qa-template|--stripe-template|--check-qa|--check-stripe)
    case "$1" in
      --qa-template) [[ "$#" == 1 ]] || fail 'Unexpected arguments.'; exec node scripts/check-private-beta-qa-receipt.mjs --template ;;
      --stripe-template) [[ "$#" == 1 ]] || fail 'Unexpected arguments.'; exec node scripts/check-stripe-lifecycle-qa-receipt.mjs --template ;;
      --check-qa) [[ "$#" == 2 && -f "$2" ]] || fail 'Provide a redacted local receipt file.'; exec node scripts/check-private-beta-qa-receipt.mjs "$2" ;;
      --check-stripe) [[ "$#" == 2 && -f "$2" ]] || fail 'Provide a redacted local receipt file.'; exec node scripts/check-stripe-lifecycle-qa-receipt.mjs "$2" ;;
    esac
    ;;
  *) fail 'Use --build, --qa-template, --stripe-template, --check-qa FILE or --check-stripe FILE.' ;;
esac
