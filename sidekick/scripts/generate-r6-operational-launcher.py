"""Generate the fixed owner launcher and complete runtime source pins. No build/network."""
from pathlib import Path
import hashlib,json,re
repo=Path(__file__).resolve().parents[2]
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
pending=[repo/'sidekick/scripts/r6-owner-operational.mjs'];seen=set()
while pending:
    p=pending.pop()
    if p in seen:continue
    assert p.is_file() and not p.is_symlink();seen.add(p)
    for text in re.findall(r"(?:from\s*|import\(\s*)['\"](\.{1,2}/[^'\"]+\.mjs)['\"]",p.read_text()):
        # The only non-runtime import is the generator's pinned Worker template.
        if p.name=='prepare-r6-hosted-fixture.mjs' and text=='./index.mjs':continue
        q=(p.parent/text).resolve();assert q.is_relative_to(repo) and q.is_file(),(p,text)
        pending.append(q)
baseline=repo/'sidekick/qa/candidates/billing-operational-migration-plan-2026-12-12.json'
seen.add(baseline)
for item in json.loads(baseline.read_text())['baseline']:seen.add(repo/'sidekick/drizzle'/item['name'])
seen.update((repo/'sidekick/qa/candidates/r6-retained-d1-2026-12-13').iterdir())
seen.add(repo/'sidekick/release/private-ctr-consolidated-2026-12-12-r6/release.json')
assert 5<=len(seen)<=100
graph={'schemaVersion':1,'files':{str(p.relative_to(repo)):sha(p) for p in sorted(seen)}}
gpath=repo/'sidekick/qa/candidates/r6-owner-operational-source.json';gpath.write_text(json.dumps(graph,indent=2)+'\n');pin=sha(gpath)
body='''#!/bin/bash
# Fixed owner-local entry. No install, CLI authentication or cached credential use.
set +x +v
set -euo pipefail
umask 077
stop(){ builtin printf '%s\\n' 'STOP: R6 owner entry held. Preserve private state; no retry or login.' >&2; exit 1; }
[[ $- == *p* ]] || stop
for key in "${!NODE_@}" "${!CLOUDFLARE_@}" "${!CF_@}" "${!WRANGLER_@}" "${!DYLD_@}" "${!LD_@}" "${!PERL@}" "${!PSK_R6_@}" "${!PSK_DARK_@}" "${!PSK_D1_@}"; do [[ -z "$key" ]] || stop; done
for key in BASH_ENV ENV SSL_CERT_FILE SSL_CERT_DIR OPENSSL_CONF OPENSSL_MODULES SSLKEYLOGFILE CURL_CA_BUNDLE REQUESTS_CA_BUNDLE HTTP_PROXY HTTPS_PROXY ALL_PROXY NO_PROXY http_proxy https_proxy all_proxy no_proxy; do [[ ${!key+x} != x ]] || stop; done
IFS=$' \\t\\n'
[[ ${BASH_SOURCE[0]} == /* && ! -L ${BASH_SOURCE[0]} && ${HOME:-} == /* ]] || stop
[[ $# == 1 || $# == 2 ]] || stop
case "$1" in --check-package|--prepare) [[ $# == 1 ]] || stop;; --approved-dark|--approved-full|--approved-reconcile) [[ $# == 2 && ${#2} == 64 && $2 != *[!a-f0-9]* ]] || stop;; *) stop;; esac
folder=$(builtin cd -P -- "${BASH_SOURCE[0]%/*}" && builtin pwd -P) || stop
project=$(builtin cd -P -- "$folder/../.." && builtin pwd -P) || stop
core="$folder/r6-owner-operational.mjs"
sealed="$project/../Sealed"
graph_pin=GRAPH_PIN
checksum(){ local p; p=$(/usr/bin/env -i PATH=/usr/bin:/bin /usr/bin/shasum -a 256 "$1" 2>/dev/null) || stop; builtin printf '%s' "${p%% *}"; }
verify_sources(){
 local pin file
 [[ $(checksum "$project/sidekick/qa/candidates/r6-owner-operational-source.json") == "$graph_pin" ]] || stop
 while builtin read -r pin file; do [[ -f "$project/$file" && ! -L "$project/$file" && $(checksum "$project/$file") == "$pin" ]] || stop; done <<'R6_PINS'
SOURCE_PINS
R6_PINS
}
verify_sources
node=''
for candidate in /opt/homebrew/bin/node /usr/local/bin/node /usr/bin/node; do if [[ -x "$candidate" && ! -d "$candidate" ]]; then node=$candidate; break; fi; done
[[ -n "$node" ]] || stop
node_pin=$(checksum "$node")
/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" -e 'if(!/^v(?:22|24)\\./.test(process.version))process.exit(1);import("node:sqlite").catch(()=>process.exit(1))' || stop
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
builtin printf '\\n' >&2
[[ ${#secret} -ge 20 && ${#secret} -le 1024 && $secret != *[!A-Za-z0-9._~-]* ]] || stop
verify_sources
[[ $(checksum "$node") == "$node_pin" ]] || stop
# The approved combined purpose grant is reused internally for its fixed slots.
# It is never placed in argv, environment, project files, logs or receipts.
builtin printf '%s\\n%s\\n%s\\n' "$secret" "$secret" "$secret" | /usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$node" "$core" "$1" "$sealed" "$graph_pin" "$2"
unset -v secret
'''.replace('GRAPH_PIN',pin).replace('SOURCE_PINS','\n'.join(h+' '+p for p,h in graph['files'].items()))
(repo/'sidekick/scripts/r6-owner-operational.sh').write_text(body)
print(json.dumps({'files':len(seen),'graphSHA256':pin,'launcherSHA256':sha(repo/'sidekick/scripts/r6-owner-operational.sh')}))
