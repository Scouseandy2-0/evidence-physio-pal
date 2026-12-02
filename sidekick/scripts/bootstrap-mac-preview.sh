#!/bin/bash
# Fresh, isolated Mac checkout; no existing project folder is modified.
set -euo pipefail
umask 077
source_ref=${PHYSIOSIDEKICK_SOURCE_REF:-}
if ! [[ "$source_ref" =~ ^[0-9a-f]{40}$ ]]; then
  echo 'Set PHYSIOSIDEKICK_SOURCE_REF to the reviewed full commit SHA.' >&2
  exit 1
fi
if [ "$(uname -s)" != Darwin ]; then echo 'This bootstrap is for macOS.' >&2; exit 1; fi
task_dir=$(mktemp -d "${TMPDIR:-/tmp}/physiosidekick-deploy.XXXXXX")
echo "Using a fresh project copy in: $task_dir"

if ! command -v node >/dev/null 2>&1 || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 24 ? 0 : 1)' 2>/dev/null; then
  case "$(uname -m)" in
    arm64) node_arch=arm64 ;;
    x86_64) node_arch=x64 ;;
    *) echo 'Unsupported Mac architecture.' >&2; exit 1 ;;
  esac
  echo 'Preparing a temporary official Node 24 runtime; system settings stay unchanged.'
  /usr/bin/curl --fail --show-error --location https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt --output "$task_dir/node-checksums.txt"
  node_archive=$(awk -v suffix="-darwin-$node_arch.tar.gz" '$2 ~ /^node-v24\./ && substr($2,length($2)-length(suffix)+1)==suffix { print $2 }' "$task_dir/node-checksums.txt")
  if [ -z "$node_archive" ] || [[ "$node_archive" = *$'\n'* ]]; then echo 'Could not identify the official Node archive.' >&2; exit 1; fi
  /usr/bin/curl --fail --show-error --location "https://nodejs.org/dist/latest-v24.x/$node_archive" --output "$task_dir/$node_archive"
  expected=$(awk -v file="$node_archive" '$2==file { print $1 }' "$task_dir/node-checksums.txt")
  actual=$(/usr/bin/shasum -a 256 "$task_dir/$node_archive" | awk '{print $1}')
  if [ "$actual" != "$expected" ]; then echo 'Node checksum mismatch. Stopping.' >&2; exit 1; fi
  /usr/bin/tar -xzf "$task_dir/$node_archive" -C "$task_dir"
  export PATH="$task_dir/${node_archive%.tar.gz}/bin:$PATH"
fi

/usr/bin/curl --fail --show-error --location \
  "https://codeload.github.com/Scouseandy2-0/evidence-physio-pal/tar.gz/$source_ref" --output "$task_dir/source.tar.gz"
/usr/bin/tar -xzf "$task_dir/source.tar.gz" -C "$task_dir"
export PHYSIOSIDEKICK_SOURCE_REF="$source_ref"
/bin/bash "$task_dir/evidence-physio-pal-$source_ref/sidekick/scripts/deploy-protected-preview.sh"
