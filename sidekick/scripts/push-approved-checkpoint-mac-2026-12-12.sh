#!/bin/bash
# Owner-run transfer for the four commits explicitly approved on 12 December 2026.
# Does not start login, install software, change global Git settings or deploy.
set -euo pipefail
umask 077
fail() { printf '\nSTOP: %s\n' "$*" >&2; exit 1; }
export GIT_TERMINAL_PROMPT=0 GH_PROMPT_DISABLED=1
bundle_dir=$(cd -- "$(dirname -- "$0")" && pwd)
bundle="$bundle_dir/PhysioSidekick-approved-checkpoint-165844a.bundle"
expected_hash=87ca1d956306b2e1ac59e8e12facee70f29ed0e0cbb0fa5cd0a9659fdd81e4a1
base=64dd3379bdad07ab07cae5feec21d3d7a5cf7ffb
tip=165844a3c80c698b9a11762d003a4b16bfaffc8f
branch=fix/email-recovery-20261202-163755
command -v gh >/dev/null || fail 'GitHub CLI is unavailable. Nothing pushed.'
command -v git >/dev/null || fail 'Git is unavailable. Nothing pushed.'
[ -f "$bundle" ] || fail 'Keep the script beside its bundled .bundle file. Nothing pushed.'
actual_hash=$(shasum -a 256 "$bundle")
actual_hash=${actual_hash%% *}
[ "$actual_hash" = "$expected_hash" ] || fail 'Transfer file checksum mismatch. Nothing pushed.'
if ! gh auth status --hostname github.com >/dev/null 2>&1; then
  fail 'Mac GitHub CLI needs sign-in. Nothing pushed. Report this STOP message; do not send credentials.'
fi
account=$(gh api user --jq .login) || fail 'Could not confirm GitHub account. Nothing pushed.'
[ "$account" = Scouseandy2-0 ] || fail "Signed into a different GitHub account ($account). Nothing pushed."
transfer_tmp=$(mktemp -d "${TMPDIR:-/tmp}/physiosidekick-checkpoint.XXXXXX")
trap 'rm -rf -- "$transfer_tmp"' EXIT
# No checkout means no project scripts, filters, dependency installation or app execution.
git -c core.hooksPath=/dev/null clone --quiet --no-checkout --single-branch \
  --branch psk-approved-transfer-165844a "$bundle" "$transfer_tmp/repo"
psk_git() {
  git -C "$transfer_tmp/repo" -c core.hooksPath=/dev/null \
    -c credential.helper= \
    -c 'credential.https://github.com.helper=!gh auth git-credential' "$@"
}
[ "$(psk_git rev-parse HEAD)" = "$tip" ] || fail 'Unexpected transfer tip. Nothing pushed.'
expected_commits=$'3498f2aea6cdeee6d03e443ed26fb17b27111c39\n6d20cce2c4052f7d8b2a3ab2f87954563362a01b\n07026697c274018fd9bb6572542ca8bd59cc90c7\n165844a3c80c698b9a11762d003a4b16bfaffc8f'
[ "$(psk_git rev-list --reverse "$base..$tip")" = "$expected_commits" ] || fail 'Unexpected commit range. Nothing pushed.'
psk_git remote set-url origin https://github.com/Scouseandy2-0/evidence-physio-pal.git
psk_git fetch --quiet origin "refs/heads/$branch"
remote_head=$(psk_git rev-parse FETCH_HEAD)
if [ "$remote_head" = "$tip" ]; then
  printf '\nALREADY SAVED: GitHub branch is at %s. Nothing uploaded.\n' "$tip"
  exit 0
fi
[ "$remote_head" = "$base" ] || fail "GitHub branch changed to $remote_head. Preserve it and report this message. Nothing pushed."
printf '\nPushing the four approved commits only. No deployment or activation.\n'
# Normal fast-forward push: a concurrent newer branch cannot be overwritten.
psk_git push origin "$tip:refs/heads/$branch"
readback=$(psk_git ls-remote --exit-code origin "refs/heads/$branch")
readback=${readback%%[[:space:]]*}
[ "$readback" = "$tip" ] || fail "Push returned but readback is $readback. Report this message; do not retry."
printf '\nVERIFIED: GitHub branch %s is at %s.\n' "$branch" "$tip"
printf 'Four approved commits saved. No deployment or feature activation.\n'
