#!/bin/bash
# Sign-in QA only. Does not call deploy-protected-preview.sh.
set -euo pipefail
umask 077
source_ref=${PHYSIOSIDEKICK_SOURCE_REF:-}
if ! [[ "$source_ref" =~ ^[0-9a-f]{40}$ ]]; then echo 'A reviewed full source SHA is required.' >&2; exit 1; fi
if [ "$(uname -s)" != Darwin ]; then echo 'Run this isolated QA bootstrap on the Mac.' >&2; exit 1; fi
for node_path in /opt/homebrew/opt/node@24/bin /usr/local/opt/node@24/bin; do
  if [ -x "$node_path/node" ]; then export PATH="$node_path:$PATH"; break; fi
done
if ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 24 ? 0 : 1)'; then
  echo 'Node 24 or later is required. No provider changes made.' >&2; exit 1
fi
task_dir=$(mktemp -d "${TMPDIR:-/tmp}/physiosidekick-signin-source.XXXXXX")
/usr/bin/curl --fail --show-error --location "https://codeload.github.com/Scouseandy2-0/evidence-physio-pal/tar.gz/$source_ref" --output "$task_dir/source.tar.gz"
/usr/bin/tar -xzf "$task_dir/source.tar.gz" -C "$task_dir"
cd "$task_dir/evidence-physio-pal-$source_ref/sidekick"
receipt_dir=${PHYSIOSIDEKICK_QA_RECEIPT_DIR:-}
if [ -z "$receipt_dir" ] && [ "${PHYSIOSIDEKICK_QA_NEW:-0}" != 1 ]; then receipt_dir=$(node scripts/find-signin-qa-receipt.mjs "$HOME/Documents"); fi
if [ -z "$receipt_dir" ]; then receipt_dir=$(mktemp -d "$HOME/Documents/PhysioSidekick-Signin-QA.XXXXXX"); fi
printf 'Using private QA receipt: %s\n' "$receipt_dir"
npm ci --no-audit --no-fund >"$receipt_dir/application-install.log" 2>&1
npm install --prefix "$task_dir/qa-tools" --no-audit --no-fund wrangler@4.170.0 >"$receipt_dir/qa-tools-install.log" 2>&1
export PHYSIOSIDEKICK_QA_MODULES="$task_dir/qa-tools/node_modules"
export PHYSIOSIDEKICK_SOURCE_REF="$source_ref"
node scripts/deploy-signin-qa.mjs "$receipt_dir"
