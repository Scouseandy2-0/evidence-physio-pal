#!/usr/bin/env bash
# Run only after separately approving one gated disposable QA fixture.
set +x
set -euo pipefail
umask 077
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
[[ "$(node -v 2>/dev/null)" == v24.22.3 ]] ||
  { echo 'STOP: Use Node 24.22.3.'; exit 1; }
[[ -z "$(git status --porcelain)" ]] || { echo 'STOP: Use the clean pinned checkout.'; exit 1; }
unset CLOUDFLARE_API_TOKEN
node scripts/verify-private-beta-candidate.mjs --protected-hosted-qa
if ! node scripts/rehearse-private-beta-hosted.mjs --scoped-delta; then
  echo 'STOP: Local scoped rehearsal failed before credentials or Cloudflare changes.'
  exit 1
fi
run="${PWD%/sidekick}/../scoped-delta-session"
[[ ! -e "$run" ]] || { echo 'STOP: An earlier delta attempt must be reconciled before rerunning.'; exit 1; }
read -r -s -p 'Temporary Project Sherlock Cloudflare token (hidden), then Enter: ' CLOUDFLARE_API_TOKEN </dev/tty
printf '\n'
[[ -n "$CLOUDFLARE_API_TOKEN" ]] || { echo 'STOP: No token entered.'; exit 1; }
export CLOUDFLARE_API_TOKEN
trap 'unset CLOUDFLARE_API_TOKEN' EXIT
node scripts/run-mac-private-beta-hosted.mjs --verify-one-scoped-release-delta "$run" </dev/tty
