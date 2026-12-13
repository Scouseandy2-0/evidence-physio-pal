#!/bin/bash
# Owner Mac only. Invoke with the separately pinned privileged Bash entry.
set +x +v
set -euo pipefail
umask 077
stop(){ builtin printf '%s\n' 'STOP: D1 owner launcher held. No fallback or retry; preserve private state.' >&2; exit 1; }
[[ $- == *p* ]] || stop
for key in "${!NODE_@}" "${!CLOUDFLARE_@}" "${!CF_@}" "${!WRANGLER_@}" "${!DYLD_@}" "${!LD_@}" "${!PERL@}" "${!PSK_R6_@}" "${!PSK_DARK_@}" "${!PSK_D1_@}"; do [[ -z "$key" ]] || stop; done
for key in BASH_ENV ENV SSL_CERT_FILE SSL_CERT_DIR OPENSSL_CONF OPENSSL_MODULES SSLKEYLOGFILE CURL_CA_BUNDLE REQUESTS_CA_BUNDLE HTTP_PROXY HTTPS_PROXY ALL_PROXY NO_PROXY http_proxy https_proxy all_proxy no_proxy; do [[ ${!key+x} != x ]] || stop; done
IFS=$' \t\n'
[[ $# == 1 && ${BASH_SOURCE[0]} == /* && ! -L ${BASH_SOURCE[0]} && ${HOME:-} == /* ]] || stop
case "$1" in --check-package) action=check;; --approved-create) action=create;; --approved-readback) action=readback;; *) stop;; esac
folder=$(builtin cd -P -- "${BASH_SOURCE[0]%/*}" && builtin pwd -P) || stop
core="$folder/r6-owner-d1-create.mjs"
checksum(){ local p; p=$(/usr/bin/env -i PATH=/usr/bin:/bin /usr/bin/shasum -a 256 "$1" 2>/dev/null) || stop; builtin printf '%s' "${p%% *}"; }
verify_sources(){
 local file pin
 while builtin read -r pin file; do [[ -f "$folder/$file" && ! -L "$folder/$file" && $(checksum "$folder/$file") == "$pin" ]] || stop; done <<'PINS'
7a5cd897c1d9e1e47bb565e205e3127f60ca2548171843ae510011fbd0219c25 r6-owner-d1-create.mjs
6613741a46111fd1c9bc554005a470828a8258daa5396d671a3f9c47081e24f0 r6-retained-worker-d1-contract.mjs
2b1fc6bc745e374c2134f8b58a4ebc227030aef1970a31d4c30c6591e22838c1 r6-owner-dark-worker-compat.mjs
fc6c6f6f3359bc9b18462179d82ae8071c5ba35f336188698b61cd058983e80f r6-operational-io.mjs
PINS
}
verify_sources
node=''
for candidate in /opt/homebrew/bin/node /usr/local/bin/node /usr/bin/node; do if [[ -x "$candidate" && ! -d "$candidate" ]]; then node=$candidate; break; fi; done
[[ -n "$node" ]] || stop
node_pin=$(checksum "$node")
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" -e 'if(!/^v(?:22|24)\./.test(process.version))process.exit(1)' || stop
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" --check "$core" >/dev/null || stop
if [[ $action == check ]]; then /usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" "$core" --check-package || stop; builtin printf '%s\n' 'VERIFIED: exact D1 owner package only. No credentials, operation or network.'; exit 0; fi
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" "$core" "--prepare-$action" || stop
[[ -t 0 && -t 1 ]] || stop
worker_secret=''; d1_secret=''
trap 'unset -v worker_secret d1_secret' EXIT
trap 'unset -v worker_secret d1_secret; exit 130' HUP INT TERM
builtin printf 'Existing approved isolated-account Worker token (hidden): ' >&2
IFS= builtin read -r -s worker_secret || stop
builtin printf '\nNew approved isolated-account D1 token (hidden): ' >&2
IFS= builtin read -r -s d1_secret || stop
builtin printf '\n' >&2
for secret in "$worker_secret" "$d1_secret"; do [[ ${#secret} -ge 20 && ${#secret} -le 1024 && $secret != *[!A-Za-z0-9._~-]* ]] || stop; done
unset -v secret
verify_sources
[[ $(checksum "$node") == "$node_pin" ]] || stop
builtin printf '%s\n%s\n' "$worker_secret" "$d1_secret" | /usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" "$core" "--approved-$action"
unset -v worker_secret d1_secret
