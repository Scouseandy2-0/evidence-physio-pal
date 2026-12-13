# R6 controlled owner-Mac access — definitive procedure

**Current status — completed successfully:** the owner-approved corrected run at `5672c2ec7b119252e7dc1b4eeeaa0bdfe13d9649` passed deployment/traffic, incumbent version/bindings and the fixed D1 metadata reads. Eleven migration names/order and all three scoped billing DDL hashes match the saved predecessor exactly; see `qa/evidence/owner-preflight-success-review-2026-12-13.json`. No additional read is requested. This is not full schema/R6 hosted acceptance.

**Token lifecycle override:** Andrew explicitly instructed that the existing two private read tokens remain available for troubleshooting until 23:59 GMT today. This supersedes the earlier deletion-after-attempt instruction below. Do not delete/recreate them now, broaden their scopes or change default OAuth. Future operations still require explicit scope approval; the last one-run approval is consumed. The following creation/execution sections are retained as historical/prepared procedure, not new instructions to run it again.

**Previous stopped attempt, 13 December:** the owner approved and completed one attempt at checkpoint `77e98c52…`. It stopped at deployment_status with MALFORMED_SUCCESS_JSON, exit 0; later version and D1 stages were not invoked. A wrapper defect set WRANGLER_LOG=error, suppressing the pinned CLI's successful JSON. This has been reproduced offline using the actual pinned vendor handlers/logger and corrected to log, with standard disk logging disabled by WRANGLER_WRITE_LOGS=false. Strict JSON parsing, redaction, fixed commands and first-failure stopping are unchanged. No genuine resource readback is yet validated. The previous execution approval is consumed; another read and any fresh token creation need separate approval. The two used tokens should be deleted as previously approved; completion is not yet confirmed. No login or automatic retry.

The owner has now confirmed the exact Worker-only role and account D1 Read are available in the actual account UI, with expiry stated as 23:59 GMT today. D1's broader exposure remains unchanged. The following procedure is prepared for a newly approved attempt only.

13 December 2026. Replaces the previous launcher instructions after checkpoint `26526f779f960627cdc25fe13ebbed4c41dc6740`. Existing R6, floor and prior accepted evidence are unchanged. **Preparation is authorised; token creation and the live read each need separate owner approval.** Do not run an older launcher or repeat OAuth login.

The confirmed weakness was before the JavaScript guard: Node preloads could run during local pin verification, and normal Bash could consume BASH_ENV before entering the launcher. The corrected invocation starts absolute `/bin/bash` in privileged, non-login mode, rejects inherited runtime/credential/TLS overrides using builtins, verifies the launcher hash, then runs it. The launcher similarly guards before external commands, checks its adjacent wrapper, uses only fixed existing `/opt/homebrew/bin/node` or `/usr/local/bin/node`, removes unrelated exports and checks cached package pins before hidden prompts. It never installs a runtime. `-p` here disables inherited shell startup; it does not request root or sudo.

## Checkpoint and pins

Save and independently verify the correction checkpoint first using the pack's separate GitHub checkpoint script. It invokes no Cloudflare operation. The owner access pack must contain these exact bytes:

| File | SHA-256 |
| --- | --- |
| r6-cloudflare-readonly-preflight.mjs | `17a360d647a3b71cba12229e34e2591d18ffe14306699ed1aae2b931f8992560` |
| r6-owner-product-readonly.sh | `d764733586b09c459fc0125e7e10d2f50a8c826c6018b72e0623032ba77b81df` |

Wrangler remains **4.169.1**. Existing auth-function `85bef58053f84f81fed33e51b94335521671a14142be7fa18e0351a89cc725c6` and complete CLI-source `02d03426bd6d29cd940d16b609974857e1727eaf801233751f6a2a5d096aa8c1` remain pinned. Added checks bind package.json `a73d379f587c640bf00d1b9c8e9df6423acc51d9d85212364727e1b0581a6721` and the **executed** bin/wrangler.js `d35986bcb0dc16bf6b9515fd2ba0d431b5705c80730702b764f0286a3b825414`. Before requesting tokens, cache-local resolution and exact versions of cloudflare, undici, esbuild, miniflare and workerd are checked without loading their code. A missing/wrong cache stops, with no installation or search after a pin failure.

Trust boundary: this is **not full byte-level attestation of Node, its linked native libraries or the entire external/transitive npm tree**. Their existing owner-controlled installation remains trusted. Versions and resolution checks do not prove untouched dependency bytes. This bounded correction addresses inherited execution injection and unpinned Wrangler entrypoint/metadata; it makes no claim to withstand an already compromised Mac, malicious installation or concurrent file replacement. Do not enter credentials if the local installation is suspect. The owner executable still refuses OAuth mode; default OAuth, named profiles and other projects' credential stores remain untouched.

## Approval A — exact token provisioning

Proposed: two distinct temporary **Account API tokens**, created by Andrew locally, with no additional permissions or policies:

| Token name | Policy scope / resource | Permission |
| --- | --- | --- |
| PhysioSidekick-R6-Worker-Read-20261213 | Specified Workers → only physiosidekick-preview | Individual Workers → Content Read-only |
| PhysioSidekick-R6-D1-Read-20261213 | Entire Account → only the already selected account 671951196d158c64338d275cbf853653 | D1 → Read (API permission D1 Read) |

**D1 exposure:** this credential may read other D1 databases in the same account, including unrelated projects such as Sherlock or OPSS. The fixed UUID/SQL constrains our wrapper, not the token's full authority. Worker Content Read-only also exposes that Worker's code/settings and permitted observability metadata; it grants no deploy/write permission. No broad Workers, D1 write, account administration, membership enumeration or token-management permission is requested.

After Approval A only:

1. Open the existing [Cloudflare dashboard](https://dash.cloudflare.com/), select the intended account, and go to **Manage account → Account API tokens**. In the newer layout use **Manage account → Settings → Account API tokens** under Account settings. Use the account screen, not My Profile's user-token screen. If a new login or missing-role request appears, stop and report the non-secret page label; do not change OAuth or seek wider access.
2. **Create token → Start from scratch**. For the Worker token select **Specified Workers**, pick only **physiosidekick-preview**, and choose **Individual Workers / Content Read-only**. Remove any inherited template policies. Stop if those exact restrictions are unavailable; no broader substitute.
3. Choose **Custom** expiry about two hours ahead if the form supports that time. If only dates are supported, choose **today, 13 December 2026**, checking the displayed expiry is still in the future. If this cannot cover the session, report the available non-secret options before creating anything. Do not silently accept No expiration or seven days. Avoid IP filtering unless the real outbound address is already verified; do not guess or alter network routing.
4. **Review token**. Confirm only the named Worker and read-only role, with the agreed expiry. Only the separate provisioning approval permits **Create token**. Keep its one-time secret page open privately in one tab; do not save it in a text/project file or send a screenshot/value to chat.
5. In a second tab repeat for the D1 token: **Entire Account**, only the selected intended account, **D1 / Read**, same expiry policy and no other permissions. Keep that one-time page open too. If D1 Read or the account restriction is missing, stop.

Official documentation says account tokens and per-Worker roles are generally available, including Free accounts, subject to the member's provisioning role. The actual Worker-only and D1 Read policies have now been observed in Andrew's review screens. The next token creation still needs fresh approval after disposal of the used grants. No screenshots of secret pages are needed.

## Approval B — one owner-operated read-only execution

After the checkpoint is verified, Approval A is complete and Approval B explicitly names this one three-stage run, unzip **PhysioSidekick-R6-JSON-Output-Correction** directly into Downloads. Close concurrent Wrangler operations. Copy the whole block below as one invocation; do not replace it with ordinary `bash script.sh` or a direct Node call.

```bash
/bin/bash --noprofile --norc -p -c '
set +x +v
set -eu
stop(){ builtin printf "%s\n" "STOP: launcher verification failed; no credentials requested." >&2; exit 1; }
for key in "${!NODE_@}" "${!CLOUDFLARE_@}" "${!CF_@}" "${!WRANGLER_@}" "${!DYLD_@}" "${!LD_@}" "${!PERL@}" "${!PSK_R6_@}"; do [[ -z "$key" ]] || stop; done
[[ ${BASH_ENV+x} != x && ${ENV+x} != x && ${SSL_CERT_FILE+x} != x && ${SSL_CERT_DIR+x} != x && ${OPENSSL_CONF+x} != x && ${OPENSSL_MODULES+x} != x ]] || stop
h=$(/usr/bin/env -i PATH=/usr/bin:/bin /usr/bin/shasum -a 256 "$1" 2>/dev/null) || stop
[[ ${h%% *} == d764733586b09c459fc0125e7e10d2f50a8c826c6018b72e0623032ba77b81df ]] || stop
exec /bin/bash --noprofile --norc -p "$1" --approved-read-only
' psk "$HOME/Downloads/PhysioSidekick-R6-JSON-Output-Correction/Owner/r6-owner-product-readonly.sh"
```

Copy the Worker secret from its private token tab into the first **hidden** Terminal prompt, then the D1 secret into the second. Neither is an argument, command-history entry, project file, receipt or Work message. Tokens live only in local process environment/memory; do not export them manually or enable shell tracing. Do not share credentials or full local logs. Existing proxy routing is preserved, with no TLS/network bypass.

The approved order stays exactly: deployment status → incumbent version/bindings → D1 metadata. Fixed account above, Worker **physiosidekick-preview**, incumbent **8e5e9152-beda-46c1-8514-1da1b4c9df39** at numeric 100%, database **c8e0f027-6af8-420a-891d-5a6bd80b1fbd**. D1 uses only the unchanged two metadata SELECTs embedded in the wrapper. No user rows, schema mutations or alternate targets. Any failure/mismatch stops later stages; no wrapper retry, login, permission escalation or automatic REST fallback.

Each child requests a 60-second timeout and a 4 MiB capture bound; diagnostic parsing caps each stream at 64 KiB. Synchronous termination is **not a proved absolute deadline**. Official CLI internal metadata/backoff calls remain possible. Standard Wrangler disk logging is disabled; this does not attest to every possible library/cache side effect. Share only the single STOP JSON or sanitised successful snapshot. A schema snapshot does not prove full compatibility, and management access does not establish R6 hosted acceptance.

## Revocation and receipt review

After this one attempt, successful or failed, return to **Account API tokens**, use the three-dot menu for **only these two new named tokens → Delete**, and confirm their removal. Do not delete/roll older tokens, log out, revoke OAuth or change another project's configuration. Close the one-time token tabs and replace clipboard contents with harmless text. Token revocation is part of proposed Approval A's lifecycle; it is not an instruction to remove any existing credential. If deletion is unavailable, report that limitation and rely on the agreed near-term expiry while resolving it; do not grant extra permissions.

Then send only the sanitised receipt. We will reconcile actual serving identity/traffic, DB/required bindings, false billing flags, migration inventory and predecessor hashes against approved records. Missing exact schema equivalence or remaining bindings stays open. No successful read authorises fixture resources, schema use, staging, promotion, activation, billing or deployment. R6's 68 backing assets, 41 overlays, startup/individual CPU, isolation, exact compatible floor/same-D1 rollback and cleanup retain separate gates.

Sources checked 13 December: [Account token creation and expiry](https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/), [Worker scope/roles](https://developers.cloudflare.com/workers/authorization/workers/), [D1 query token permissions](https://developers.cloudflare.com/api/d1/methods/query/), [token deletion](https://developers.cloudflare.com/workers/wrangler/commands/general/#logout), [Bash privileged startup](https://www.gnu.org/software/bash/manual/html_node/The-Set-Builtin.html), [Node environment preloads](https://nodejs.org/api/cli.html#node_optionsoptions). No account change or live Cloudflare request was performed during preparation.
