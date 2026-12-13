#!/bin/bash -p
# Held local source verification only. No credential prompt, login or executor.
set +x +v
set -euo pipefail
fail(){ builtin printf '%s\n' 'STOP: source/launch guard; no credentials requested.' >&2; exit 1; }
[[ $- == *p* && $# -eq 0 ]] || fail
for key in "${!NODE_@}" "${!CLOUDFLARE_@}" "${!CF_@}" "${!WRANGLER_@}" "${!DYLD_@}" "${!LD_@}" "${!PERL@}" "${!PSK_R6_@}"; do [[ -z "$key" ]] || fail; done
[[ ${BASH_ENV+x} != x && ${ENV+x} != x && ${SSL_CERT_FILE+x} != x && ${SSL_CERT_DIR+x} != x && ${OPENSSL_CONF+x} != x && ${OPENSSL_MODULES+x} != x && ${CURL_CA_BUNDLE+x} != x && ${REQUESTS_CA_BUNDLE+x} != x && ${HTTP_PROXY+x} != x && ${HTTPS_PROXY+x} != x && ${ALL_PROXY+x} != x && ${NO_PROXY+x} != x && ${http_proxy+x} != x && ${https_proxy+x} != x && ${all_proxy+x} != x && ${no_proxy+x} != x ]] || fail
unset CDPATH GLOBIGNORE
IFS=$' \t\n'
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
[[ "$0" == */* ]] || fail
root=$(builtin cd -P -- "${0%/*}/../.." && builtin pwd -P)
helper="$root/sidekick/scripts/r6-source-preflight.mjs"
graph=sidekick/qa/candidates/r6-isolated-execution-graph-2026-12-13.json
actual=$(/usr/bin/env -i PATH=/usr/bin:/bin /usr/bin/shasum -a 256 "$helper" 2>/dev/null); actual=${actual%% *}
[[ "$actual" == 5fffb8c55127be9c6b5bf7da967f5287a93cfcdd8e2376fbc080368076c97c18 ]] || fail
node=''
for candidate in /opt/homebrew/bin/node /usr/local/bin/node; do if [[ -x "$candidate" ]]; then node="$candidate"; break; fi; done
if [[ -z "$node" ]]; then builtin printf '%s\n' '{"outcome":"held_missing_preflight_runtime","credentialsRequested":false,"networkRequests":0,"mutations":0}'; exit 0; fi
/usr/bin/env -i PATH=/usr/bin:/bin "$node" "$helper" "$root" "$graph" 39d4c5b6d4d2f0da9d4868a303559bd87d821315c127083e9976c88025e67e1e
