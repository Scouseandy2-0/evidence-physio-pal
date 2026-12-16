#!/bin/bash
set -eu
kit_dir="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
stop_notice() { echo "$1"; echo 'Nothing was installed. No system settings changed.'; read -r -p 'Press Return to close. ' reply || true; exit 1; }
[ "$(uname -s)" = 'Darwin' ] || stop_notice 'This double-click launcher requires macOS.'
python_bin=''
for candidate in "$(command -v python3 || true)" /opt/homebrew/bin/python3 /usr/local/bin/python3 /Library/Frameworks/Python.framework/Versions/Current/bin/python3 /usr/bin/python3; do
  [ -n "$candidate" ] && [ -x "$candidate" ] || continue
  if [ "$candidate" = /usr/bin/python3 ]; then
    developer_dir=$(/usr/bin/xcode-select -p 2>/dev/null) || continue
    [ -d "$developer_dir" ] || continue
  fi
  if "$candidate" -I -B -c 'import sys;sys.exit(0 if (3,9)<=sys.version_info<(4,0) else 1)' >/dev/null 2>&1; then python_bin="$candidate"; break; fi
done
[ -n "$python_bin" ] || stop_notice 'Existing Python3.9+ was not found. Cancel any software installation prompt and report this dependency.'
# Verify the pinned manifest and every runtime/capsule file before executing packaged code.
if ! "$python_bin" -I -B -c '
import hashlib,json,sys
from pathlib import Path,PurePosixPath
r=Path(sys.argv[1]).resolve();raw=(r/"package-manifest.json").read_bytes()
if hashlib.sha256(raw).hexdigest()!=sys.argv[2]:raise SystemExit("Manifest integrity failed")
m=json.loads(raw)
for name,spec in m["files"].items():
 p=PurePosixPath(name)
 if p.is_absolute() or ".." in p.parts or "\\" in name or str(p)!=name:raise SystemExit("Unsafe packaged path")
 f=r/p
 if any(x.is_symlink() for x in [f,*f.parents] if r in [x,*x.parents]):raise SystemExit("Packaged symlink refused")
 if not f.is_file() or f.stat().st_size!=spec["bytes"] or hashlib.sha256(f.read_bytes()).hexdigest()!=spec["sha256"]:raise SystemExit("Package integrity failed")
' "$kit_dir" '2b22c382ab1695eb973d752510b3a16e6b6fafab4e3b7a058ed6da714539daac'; then stop_notice 'Package verification failed. Download a fresh complete package; original files have not been repaired or overwritten.'; fi
exec "$python_bin" -I -B "$kit_dir/runtime/mac_visual.py" --root "$kit_dir"
