#!/bin/bash
# Invoke with /bin/bash --noprofile --norc -p. No install, CLI or cached OAuth.
set +x +v
set -euo pipefail
umask 077
stop(){ builtin printf '%s\n' 'STOP: dark Worker launcher held. No fallback or retry; keep private state.' >&2; exit 1; }
[[ $- == *p* ]] || stop
for key in "${!NODE_@}" "${!CLOUDFLARE_@}" "${!CF_@}" "${!WRANGLER_@}" "${!DYLD_@}" "${!LD_@}" "${!PERL@}" "${!PSK_R6_@}" "${!PSK_DARK_@}"; do [[ -z "$key" ]] || stop; done
for key in BASH_ENV ENV SSL_CERT_FILE SSL_CERT_DIR OPENSSL_CONF OPENSSL_MODULES SSLKEYLOGFILE CURL_CA_BUNDLE REQUESTS_CA_BUNDLE HTTP_PROXY HTTPS_PROXY ALL_PROXY NO_PROXY http_proxy https_proxy all_proxy no_proxy; do [[ ${!key+x} != x ]] || stop; done
IFS=$' \t\n'
[[ $# == 1 ]] || stop
case "$1" in --check-package) action=check;; --approved-create) action=create;; --approved-reconcile) action=reconcile;; --approved-cleanup) action=cleanup;; *) stop;; esac
[[ ${BASH_SOURCE[0]} == /* && ! -L ${BASH_SOURCE[0]} && ${HOME:-} == /* ]] || stop
folder=$(builtin cd -P -- "${BASH_SOURCE[0]%/*}" && builtin pwd -P) || stop
core="$folder/r6-owner-dark-worker-compat.mjs"
core_pin=2b1fc6bc745e374c2134f8b58a4ebc227030aef1970a31d4c30c6591e22838c1
checksum(){ local p; p=$(/usr/bin/env -i PATH=/usr/bin:/bin /usr/bin/shasum -a 256 "$1" 2>/dev/null) || stop; builtin printf '%s' "${p%% *}"; }
verify_core(){ [[ -f "$core" && ! -L "$core" && $(checksum "$core") == "$core_pin" ]] || stop; }
verify_core
node=''
for candidate in /opt/homebrew/bin/node /usr/local/bin/node /usr/bin/node; do if [[ -x "$candidate" && ! -d "$candidate" ]]; then node=$candidate; break; fi; done
[[ -n "$node" ]] || stop
node_pin=$(checksum "$node")
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" -e 'if(!/^v(?:22|24)\./.test(process.version))process.exit(1)' || stop
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" --check "$core" >/dev/null || stop
if [[ $action == check ]]; then /usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" "$core" --check-predecessor || stop; builtin printf '%s\n' 'VERIFIED: compatibility package and exact pre-create predecessor only. No credentials, network or new operation.'; exit 0; fi
# The immutable window starts before the prompt, and is never renewed on restart.
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" "$core" "--prepare-$action" || stop
[[ -t 0 && -t 1 ]] || stop
secret=''
trap 'unset -v secret' EXIT
trap 'unset -v secret; exit 130' HUP INT TERM
builtin printf 'Approved isolated-account Worker token (hidden; never paste in chat): ' >&2
IFS= builtin read -r -s secret || stop
builtin printf '\n' >&2
[[ ${#secret} -ge 20 && ${#secret} -le 1024 && $secret != *[!A-Za-z0-9._~-]* ]] || stop
verify_core
[[ $(checksum "$node") == "$node_pin" ]] || stop
# Only the inherited anonymous pipe contains the token. No environment/argv secret.
# All child environment fields below are public, fixed execution settings.
builtin printf '%s\n' "$secret" | /usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" "$core" "--approved-$action"
unset -v secret
