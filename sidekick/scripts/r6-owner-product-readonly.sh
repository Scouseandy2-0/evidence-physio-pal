#!/bin/bash -p
# Owner-approved reads only. Invoke with the separately supplied hash guard.
set +x +v
set -euo pipefail
umask 077
fail(){ builtin printf '%s\n' 'STOP: local launch guard; no login or retry. Share no credentials.' >&2; exit 1; }
# -p must apply at Bash startup; a guard inside a normal Bash cannot undo BASH_ENV.
[[ $- == *p* ]] || fail
[[ "$#" -eq 1 && "$1" == --approved-read-only ]] || fail
# Builtins only until every inherited execution/credential override is rejected.
for key in "${!NODE_@}" "${!CLOUDFLARE_@}" "${!CF_@}" "${!WRANGLER_@}" "${!DYLD_@}" "${!LD_@}" "${!PERL@}" "${!PSK_R6_@}"; do
  [[ -z "$key" ]] || fail
done
[[ ${BASH_ENV+x} != x && ${ENV+x} != x && ${SSL_CERT_FILE+x} != x && ${SSL_CERT_DIR+x} != x && ${OPENSSL_CONF+x} != x && ${OPENSSL_MODULES+x} != x ]] || fail
unset CDPATH GLOBIGNORE
IFS=$' \t\n'
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
[[ "$0" == */* && "${HOME:-}" == /* ]] || fail
root=$(builtin cd -P -- "${0%/*}" && builtin pwd -P)
script="$root/r6-cloudflare-readonly-preflight.mjs"
[[ -f "$script" ]] || fail
actual=$(/usr/bin/env -i PATH=/usr/bin:/bin /usr/bin/shasum -a 256 "$script" 2>/dev/null); actual=${actual%% *}
[[ "$actual" == 17a360d647a3b71cba12229e34e2591d18ffe14306699ed1aae2b931f8992560 ]] || fail
# Fixed existing Node locations; never PATH aliases/functions or an installation.
node=''
for candidate in /opt/homebrew/bin/node /usr/local/bin/node; do
  if [[ -x "$candidate" ]]; then node="$candidate"; break; fi
done
[[ -n "$node" ]] || fail
# Remove other inherited exports before either Node process starts. Names only;
# no environment value is printed or passed through an env command's argv.
export LANG=C
for key in $(builtin compgen -e); do
  case "$key" in
    HOME|PATH|TMPDIR|LANG|HTTP_PROXY|HTTPS_PROXY|ALL_PROXY|NO_PROXY|http_proxy|https_proxy|all_proxy|no_proxy) ;;
    *) builtin export -n "$key" || fail ;;
  esac
done
"$node" --input-type=module - "$script" <<'LOCAL_PIN_CHECK' || fail
try {
  const {pathToFileURL}=await import('node:url');
  const {verifyCachedWrangler}=await import(pathToFileURL(process.argv[2]).href);
  verifyCachedWrangler();
} catch { process.exitCode=1; }
LOCAL_PIN_CHECK
[[ -t 0 ]] || fail
trap 'unset PSK_R6_WORKER_READ_TOKEN PSK_R6_D1_READ_TOKEN' EXIT
builtin printf '%s' 'Existing approved exact-Worker read token (hidden): ' >&2
IFS= read -r -s PSK_R6_WORKER_READ_TOKEN || fail
builtin printf '\n%s' 'Existing approved account D1 Read token (hidden): ' >&2
IFS= read -r -s PSK_R6_D1_READ_TOKEN || fail
builtin printf '\n' >&2
# Token values are child-environment assignments by Bash, never env/Node argv.
# All unapproved execution overrides were refused before either Node launch.
# Export only these two inputs; invoke Node directly so secrets never become argv.
export PSK_R6_WORKER_READ_TOKEN PSK_R6_D1_READ_TOKEN
"$node" "$script" --approved-read-only --credential-mode=product-tokens
