#!/bin/bash
set -eu
# Resolve the actual extracted folder even if Terminal opened elsewhere.
HERE="$(CDPATH='' cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
if ! command -v python3 >/dev/null 2>&1; then
  printf '%s\n' 'Python 3 is required to run the local viewer.' >&2
  exit 1
fi
exec python3 -I "$HERE/launch-local.py"
