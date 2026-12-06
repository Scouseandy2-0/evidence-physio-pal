#!/usr/bin/env bash
# Preparation by default; the only remote write mode targets fresh fictional QA.
set +x
set -euo pipefail
umask 077
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
[[ "$(node -v 2>/dev/null)" == v24.22.3 && -z "$(git status --porcelain)" ]] ||
  { echo 'STOP: Use Node 24.22.3 and the clean reviewed checkout.'; exit 1; }
[[ "$#" -eq 2 && ( "$1" == --prepare || "$1" == --approve-one-disposable-qa ) ]] ||
  { echo 'Usage: start-mac-full-asset-baseline.sh --prepare|--approve-one-disposable-qa /absolute/new-work-folder'; exit 1; }
[[ "$2" == /* && ! -e "$2" && ! -L "$2" ]] || { echo 'STOP: Use a new absolute work path.'; exit 1; }
unset CLOUDFLARE_API_TOKEN CLOUDFLARE_API_KEY CF_API_TOKEN CF_API_KEY
mode="$1"
mkdir -m 700 "$2"
work="$(cd "$2" && pwd -P)"
repo="$(git rev-parse --show-toplevel)"
git -C "$repo" worktree add --quiet --detach "$work/historical" 2d5a81a01efa0e7a1866a9ea1a2af284a698456b
trap 'git -C "$repo" worktree remove --force "$work/historical" >/dev/null 2>&1 || true; unset CLOUDFLARE_API_TOKEN' EXIT
(cd "$work/historical/sidekick" && npm ci --no-audit --no-fund && npm run build)
npm ci --no-audit --no-fund
npm run build
npm run build:preview
node scripts/prepare-full-asset-baseline.mjs "$work/historical" "$work/package"
node scripts/rehearse-private-beta-hosted.mjs --full-baseline "$work/package/full-assets"
if [[ "$mode" == --prepare ]]; then
  echo 'LOCAL BASELINE READY. No token or hosted operation.'
  exit 0
fi
read -r -p 'Type DISPOSABLE QA ONLY to confirm one protected Worker and fictional D1: ' approval </dev/tty
[[ "$approval" == 'DISPOSABLE QA ONLY' ]] || { echo 'STOP: Approval not entered. No Cloudflare changes.'; exit 1; }
read -r -s -p 'Temporary Project Sherlock Cloudflare token (hidden): ' CLOUDFLARE_API_TOKEN </dev/tty
printf '\n'
[[ -n "$CLOUDFLARE_API_TOKEN" ]] || { echo 'STOP: No token entered.'; exit 1; }
export CLOUDFLARE_API_TOKEN
node scripts/run-mac-private-beta-hosted.mjs --verify-one-full-asset-baseline "$work/hosted" "$work/package/full-assets" </dev/tty
