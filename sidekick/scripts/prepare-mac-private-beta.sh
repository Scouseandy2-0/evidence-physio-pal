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
  --build-protected-qa|--verify-protected-qa|--build-acceptance|--verify-acceptance)
    [[ "$#" == 1 ]] || fail 'Expected one protected QA option.'
    [[ -z "$(git status --porcelain --untracked-files=normal)" ]] || fail 'Use a clean Git checkout.'
    if [[ "$1" == --build-protected-qa || "$1" == --build-acceptance ]]; then
      [[ ! -e node_modules && ! -L node_modules ]] || fail 'Use a new checkout without node_modules.'
      npm ci --no-audit --no-fund
      npm run check
      node scripts/build-learning-library.mjs
      node scripts/build-business-pages.mjs
      node scripts/export-notices.mjs
      node --input-type=module -e 'import {build} from "esbuild"; await build({entryPoints:["src/portfolio-exports.js"],bundle:true,format:"esm",platform:"browser",target:"es2022",minify:true,legalComments:"eof",outfile:"web/portfolio-exports.js"});'
      node scripts/build-preview.mjs --protected-qa
    fi
    node scripts/verify-private-beta-candidate.mjs --protected-hosted-qa
    if [[ "$1" == *-acceptance ]]; then
      node scripts/rehearse-private-beta-hosted.mjs --acceptance
      printf '%s\n' 'LOCAL PROTECTED ACCEPTANCE PREFLIGHT PASSED. No resources created.'
    else
      node scripts/rehearse-private-beta-hosted.mjs
      printf '%s\n' 'LOCAL PROTECTED QA PREFLIGHT PASSED. Nothing hosted, deployed or billed.'
    fi
    ;;
  --qa-template|--stripe-template|--check-qa|--check-stripe)
    case "$1" in
      --qa-template) [[ "$#" == 1 ]] || fail 'Unexpected arguments.'; exec node scripts/check-private-beta-qa-receipt.mjs --template ;;
      --stripe-template) [[ "$#" == 1 ]] || fail 'Unexpected arguments.'; exec node scripts/check-stripe-lifecycle-qa-receipt.mjs --template ;;
      --check-qa) [[ "$#" == 2 && -f "$2" ]] || fail 'Provide a redacted local receipt file.'; exec node scripts/check-private-beta-qa-receipt.mjs "$2" ;;
      --check-stripe) [[ "$#" == 2 && -f "$2" ]] || fail 'Provide a redacted local receipt file.'; exec node scripts/check-stripe-lifecycle-qa-receipt.mjs "$2" ;;
    esac
    ;;
  *) fail 'Use --build, --build-protected-qa, --verify-protected-qa, --build-acceptance, --verify-acceptance, --qa-template, --stripe-template, --check-qa FILE or --check-stripe FILE.' ;;
esac
