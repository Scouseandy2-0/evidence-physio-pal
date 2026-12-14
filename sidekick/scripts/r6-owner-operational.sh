#!/bin/bash
# Fixed owner-local entry. No install, CLI authentication or cached credential use.
set +x +v
set -euo pipefail
umask 077
stop(){ builtin printf '%s\n' 'STOP: R6 owner entry held. Preserve private state; no retry or login.' >&2; exit 1; }
[[ $- == *p* ]] || stop
for key in "${!NODE_@}" "${!CLOUDFLARE_@}" "${!CF_@}" "${!WRANGLER_@}" "${!DYLD_@}" "${!LD_@}" "${!PERL@}" "${!PSK_R6_@}" "${!PSK_DARK_@}" "${!PSK_D1_@}"; do [[ -z "$key" ]] || stop; done
for key in BASH_ENV ENV SSL_CERT_FILE SSL_CERT_DIR OPENSSL_CONF OPENSSL_MODULES SSLKEYLOGFILE CURL_CA_BUNDLE REQUESTS_CA_BUNDLE HTTP_PROXY HTTPS_PROXY ALL_PROXY NO_PROXY http_proxy https_proxy all_proxy no_proxy; do [[ ${!key+x} != x ]] || stop; done
IFS=$' \t\n'
[[ ${BASH_SOURCE[0]} == /* && ! -L ${BASH_SOURCE[0]} && ${HOME:-} == /* ]] || stop
[[ $# == 1 || $# == 2 ]] || stop
case "$1" in --check-package|--prepare) [[ $# == 1 ]] || stop;; --approved-dark|--approved-full|--approved-reconcile) [[ $# == 2 && ${#2} == 64 && $2 != *[!a-f0-9]* ]] || stop;; *) stop;; esac
folder=$(builtin cd -P -- "${BASH_SOURCE[0]%/*}" && builtin pwd -P) || stop
project=$(builtin cd -P -- "$folder/../.." && builtin pwd -P) || stop
core="$folder/r6-owner-operational.mjs"
sealed="$project/../Sealed"
graph_pin=f288b9fd8772fd05910e53a49b24b0a769dc5c6ed5a5a083ea1d74a0def924a1
checksum(){ local p; p=$(/usr/bin/env -i PATH=/usr/bin:/bin /usr/bin/shasum -a 256 "$1" 2>/dev/null) || stop; builtin printf '%s' "${p%% *}"; }
verify_sources(){
 local pin file
 [[ $(checksum "$project/sidekick/qa/candidates/r6-owner-operational-source.json") == "$graph_pin" ]] || stop
 while builtin read -r pin file; do [[ -f "$project/$file" && ! -L "$project/$file" && $(checksum "$project/$file") == "$pin" ]] || stop; done <<'R6_PINS'
1303dcf2b4b04af27d9673914b60a10618310a3736f3830a79de0358925788f7 sidekick/drizzle/0000_good_kate_bishop.sql
0d74e03011a869a03837f311fc80336bd2445b393fce306ff392df60077d3e59 sidekick/drizzle/0001_clean_lilith.sql
d257bec5031f2078a7f613f47ef006abf22ee214344fb0ce943f233ebb29a11d sidekick/drizzle/0002_goofy_ken_ellis.sql
1e8a630838a11bbe0fefc2b015f2c185c1c8f6c1de36d08ee7dd9d7c600a39a2 sidekick/drizzle/0003_accounts.sql
5967cfb7356212980dbdb0de55e672e7fd7c5d518b4912d0696c8f41ba7dcc37 sidekick/drizzle/0004_owner_guards.sql
abb0aa4ffe7a75c5c8a1d1bcb5e22bebae9b8025300ebd010a572d157e3ac0d5 sidekick/drizzle/0005_owner_recovery.sql
1d6091861d0a0450ad75c5bffec1c718aaa3649ca21326f5a9d2120e78bb10e6 sidekick/drizzle/0006_owner_email_recovery.sql
32c9f88f69bde2da245edcfcd3c105ed61466a52d4ab56bb7ad5ca6680200fc1 sidekick/drizzle/0007_account_login_budgets.sql
3687f8c7471667d9a33fc241fc35d62c907ae44345fe50450eb794080c8f5d50 sidekick/drizzle/0008_publication_budgets.sql
00047f7f5539cdc31503130199ce31e30d8dbaad1bfc243e177304f394fb02b2 sidekick/drizzle/0010_passkey_candidate.sql
56575fdcd4668556c2bba0eb462ac31d3f74343d4adf88f69443f25c79576fa1 sidekick/drizzle/0011_passkey_recovery_resume.sql
7f82ce0a8dfe4ad60ee62319c636a91c1ee83592c7d479394de83848c0c47623 sidekick/qa/candidates/billing-operational-migration-plan-2026-12-12.json
741b103ebd52d098fd08f34508f7439d0637f2a74d7e107a950b96bf76591ae3 sidekick/qa/candidates/r6-retained-d1-2026-12-13/01-schema.sql
e69f2e585b1dc6a36767c2b2cded5083723cec10b5a6e2c60382a5604a98e9e6 sidekick/qa/candidates/r6-retained-d1-2026-12-13/02-baseline-ledger.sql
7f85382721fcacf6955a83aa82a3fc26ebac9d7e1a184a5dcb259cb66f8200c1 sidekick/qa/candidates/r6-retained-d1-2026-12-13/03-fictional-account.template.sql
26a496eea74a94e808abbd0d804f39af57ee254310ad2daa3303dce8c576b500 sidekick/qa/candidates/r6-retained-d1-2026-12-13/04-verify-schema.sql
2003a2953ca6c657d1c71b5e25fd261850d08d946e4b92b89b34c22969e74fea sidekick/qa/candidates/r6-retained-d1-2026-12-13/05-verify-ledger.sql
5164f3c41e97f6e868145e9553f9ffde46b3e4e4603c212f1f6c2d9a7f925e97 sidekick/qa/candidates/r6-retained-d1-2026-12-13/06-verify-fictional-accounts.sql
7242c5534afe0207075f433bf57f3eb5ed5d0a2a5c3942975096a5f3b2fecd18 sidekick/qa/candidates/r6-retained-d1-2026-12-13/schema-manifest.json
983d3cab69900da6e5b1c4055ad9e74e03135c1c8aa851c65b37c81f7844c914 sidekick/release/private-ctr-consolidated-2026-12-12-r6/release.json
b5be83e3989a474c65a2e98554d8e726121fc8be9697e6c0b9cbfa196c261dc0 sidekick/scripts/check-r6-hosted.mjs
f158256a26ccf41f9a185fd258e58c16cfcf1b3efce1148a380356506f818511 sidekick/scripts/prepare-r6-hosted-fixture.mjs
330afea69a6988f55a26cebe40602008fad960059532f166d566a47a5f011361 sidekick/scripts/r6-cpu-calibration-wrapper.mjs
9ff48b85e01b25b0a3191ff441643cd2c310c29f77dcd9cf545e4b47bc8f8337 sidekick/scripts/r6-cpu-discovery.mjs
7a4e64ad9b57601f438ae0ec72b3b62e90a2856a4bc45c3c0831ca35fd536dd8 sidekick/scripts/r6-cpu-projection.mjs
bf621b7dfdd362c4ce120dc30a973260fd8998c4ef74c0221077e38df572d70b sidekick/scripts/r6-fixture-http-budget.mjs
3afb0468e65e4a4e38e2a1723dfc6246a0098db5ad9123ba3ad7c13fd39486ff sidekick/scripts/r6-isolated-contract.mjs
67892ad5c64ac73b81f8c8db766cd5cc42aeaf5ce3ad5b321f54c0561892da56 sidekick/scripts/r6-isolated-controller.mjs
854be2fbd30748a76a0d4150ff0fec58b8c627934e2bdf2d7f3c7cc69ea612f8 sidekick/scripts/r6-offline-recovery-contract.mjs
fc6c6f6f3359bc9b18462179d82ae8071c5ba35f336188698b61cd058983e80f sidekick/scripts/r6-operational-io.mjs
2b1fc6bc745e374c2134f8b58a4ebc227030aef1970a31d4c30c6591e22838c1 sidekick/scripts/r6-owner-dark-worker-compat.mjs
3ebb9fa99b799125fbdbbe6a128da264af0d1629e308af32a38a5b1e33ba9699 sidekick/scripts/r6-owner-operational.mjs
1409148a24760573340b6b6922c2367c347cbe0b26e0a5011feb615c92fb6a02 sidekick/scripts/r6-private-recovery-journal.mjs
c64c6e4b6e46970f7822c9d380ac58537051f9a14f143d91d9eab2d2948d44b0 sidekick/scripts/r6-provider-envelope.mjs
57be5b83470c9085b94fa0d8196be8d74c863abe8ad94dbb5205777725eb71f7 sidekick/scripts/r6-retained-anchors.mjs
6af1248eb292e1a5311603b9f22e568bd649dd4ccf5db8638658b19a874ab34d sidekick/scripts/r6-retained-assets.mjs
47e80a9fe6c82d6a00fbd7adbb3b1a43af835fcb61eea49b38d7895c73318c6e sidekick/scripts/r6-retained-cleanup.mjs
1e214679b8485e757d0578ce3f1c60752853983235b8306c398020d5da74a6f7 sidekick/scripts/r6-retained-schema.mjs
6613741a46111fd1c9bc554005a470828a8258daa5396d671a3f9c47081e24f0 sidekick/scripts/r6-retained-worker-d1-contract.mjs
13825ed3174cb5279c5fd2fca151e692c67645b0411461b300f06b500327ac3d sidekick/scripts/r6-version-verification.mjs
R6_PINS
}
verify_sources
node=''
for candidate in /opt/homebrew/bin/node /usr/local/bin/node /usr/bin/node; do if [[ -x "$candidate" && ! -d "$candidate" ]]; then node=$candidate; break; fi; done
[[ -n "$node" ]] || stop
node_pin=$(checksum "$node")
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" -e 'if(!/^v(?:22|24)\./.test(process.version))process.exit(1);import("node:sqlite").catch(()=>process.exit(1))' || stop
if [[ $1 == --check-package ]]; then /usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" "$core" --check-package || stop; exit 0; fi
if [[ $1 == --prepare ]]; then /usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" "$core" --prepare "$sealed" "$graph_pin" || stop; exit 0; fi
profile=${1#--approved-}
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" "$core" "--preflight-$profile" "$sealed" "$graph_pin" "$2" || stop
[[ -t 0 && -t 1 ]] || stop
secret=''
trap 'unset -v secret' EXIT
trap 'unset -v secret; exit 130' HUP INT TERM
builtin printf 'Approved isolated QA purpose token (hidden; copy it only now): ' >&2
IFS= builtin read -r -s secret || stop
builtin printf '\n' >&2
[[ ${#secret} -ge 20 && ${#secret} -le 1024 && $secret != *[!A-Za-z0-9._~-]* ]] || stop
verify_sources
[[ $(checksum "$node") == "$node_pin" ]] || stop
# The approved combined purpose grant is reused internally for its fixed slots.
# It is never placed in argv, environment, project files, logs or receipts.
builtin printf '%s\n%s\n%s\n' "$secret" "$secret" "$secret" | /usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" "$core" "$1" "$sealed" "$graph_pin" "$2"
unset -v secret
