# D1 owner procedure — exact local package and separate approval decisions

13 December 2026. Starting verified GitHub head **b3f7a0e9ab6d805b8079a97def772c3036733dcd**. No live execution or credential creation is authorised by this document. The accepted dark Worker, exact R6/floor and all earlier evidence remain unchanged.

**COMPLETED — do not rerun the commands below.** Owner approved D1 A/B/C and completed the exact procedure successfully. Database UUID **0df2b1a3-a97c-48b8-972d-d5f5e228b332**, original creation **2026-12-13T20:35:16.300Z**, five management reads/one creation, independent identity verified; same Worker remains dark/empty. [Accepted receipt](../qa/evidence/r6-owner-d1-verified-2026-12-13.json). Commands and proposed approvals below preserve the original package record, not renewed execution authority.

The owner reported updating the retained QA token rather than creating a separate D1 credential, then followed the hidden-input flow. Consequently close-out is **remove temporary D1 Write only**, retaining original Workers permission and expiry; do not delete the retained combined token. Removal is unconfirmed. The 30-minute purpose limit runs from that update, not from token rolling or script completion. No secret is needed in Work.

Retain the acknowledged DB unbound with the same Worker for manual review **14 December 16:54 GMT**. All later schema, bindings, upload, deployment, logging and cleanup remain unapproved. Original operation cutoffs **13 December 20:42:39.116 / 20:57:39.116 GMT** are not renewed. This successful stage requires no further Cloudflare command.

## 1. Completed Gate C — no repeat inspection

Correct account **PhysioSidekick R6 Disposable QA**, ID **09bd718f25630e02eba101377080432a**. Your 19:35 GMT D1 screenshot shows **0/10 DB; 0/5M daily reads; 0/100k daily writes; 0 B/5 GB storage**, with no mandatory payment notice visible. You separately confirmed Free. This is accepted capacity evidence, not a complete dependency inventory or successful creation admission. The original account's historic 7/10 leaves three in that historical context; plan conservatively for only **one** new DB and do not treat the new account display as extra cross-account entitlement.

For orientation only: existing login → select this exact account → **Storage & databases → D1 SQL Database**; **Compute → Workers plans**. Do not repeat completed inspection or click Create Database, query, upgrade or trial.

## 2. Next action now — save source and check the Mac package, no credentials

Download/unzip **PhysioSidekick-R6-D1-Owner-Procedure.zip** into Downloads. Run the source/evidence checkpoint command in the package README using your existing Mac GitHub CLI. No login is started. Then run this exact local command:

```bash
/bin/bash --noprofile --norc -p -c '
set +x +v
set -eu
stop(){ builtin printf "%s\n" "STOP: D1 owner entry verification held; no credentials requested. Do not retry." >&2; exit 1; }
for key in "${!NODE_@}" "${!CLOUDFLARE_@}" "${!CF_@}" "${!WRANGLER_@}" "${!DYLD_@}" "${!LD_@}" "${!PERL@}" "${!PSK_R6_@}" "${!PSK_DARK_@}" "${!PSK_D1_@}"; do [[ -z "$key" ]] || stop; done
for key in BASH_ENV ENV SSL_CERT_FILE SSL_CERT_DIR OPENSSL_CONF OPENSSL_MODULES SSLKEYLOGFILE CURL_CA_BUNDLE REQUESTS_CA_BUNDLE HTTP_PROXY HTTPS_PROXY ALL_PROXY NO_PROXY http_proxy https_proxy all_proxy no_proxy; do [[ ${!key+x} != x ]] || stop; done
h=$(/usr/bin/env -i PATH=/usr/bin:/bin /usr/bin/shasum -a 256 "$1" 2>/dev/null) || stop
[[ ${h%% *} == 81d7b7f4e966f9b54a8ff9b055f6a4a2155ce34f8e89d724cd1f1d2676677b33 ]] || stop
exec /bin/bash --noprofile --norc -p "$1" "$2"
' psk "$HOME/Downloads/PhysioSidekick-R6-D1-Owner-Procedure/Owner/r6-owner-d1-create.sh" --check-package
```

Expected: `local_package_only`, followed by `VERIFIED: exact D1 owner package only. No credentials, operation or network.` It verifies the complete four-file ESM graph, existing Node 22/24 and syntax; installs nothing, opens no private operation, requests no token and makes no network call. Mac runtime acceptance is outstanding until you report that result. A failure stops; no login, installation or repeat workaround.

## 3. Three separate post-capacity approval decisions

**A — Temporary credential.** Approve creating **one** account API token named **PhysioSidekick-R6-D1-Bootstrap-20261213** in isolated account **09bd718f25630e02eba101377080432a**, with **D1 Write only** and no other policy. This is **account-wide D1 authority**, including reading/writing/deleting every D1 in that isolated account; it is not database-specific. No access to the original shared account is proposed. If the displayed summary differs, stop before creating it.

Dashboard steps **only after A approval**: select isolated account → account settings **Access management → Account API tokens → Create token** → name above → **Entire Account** policy → search **D1**, select **D1 Write only**. Do not select Workers Editor/Admin, R2, billing or user-administration permissions. Review the summary and selected account before Create token. Use the shortest supported expiry covering the operation, no later than **13 December 23:59 GMT**. If only calendar-date controls are offered, choose **Today**, confirm the actual displayed expiry and explicitly accept the residual bearer lifetime until revocation/that expiry. No seven-day/no-expiration substitute. If D1 Write alone or the account restriction is unavailable, stop; do not broaden the grant.

Start a **30-minute owner timer when creating the D1 token**. Keep it local for the hidden Terminal prompt; never put it in chat, a screenshot, arguments, shell history, environment, Git or files. Revoke it on completion of its approved purpose, and no later than that timer, even if a script readback deadline is later. If the provider can enforce an earlier exact-time expiry, prefer that. The local script cannot revoke or prove revocation and does not narrow the token's underlying authority.

**B — Exact database creation and independent verification.** Approve the exact retained Worker's two metadata/zero-version GETs using the **existing retained isolated-account Workers credential**, solely for those reads; complete empty D1 inventory; **one POST** for **physiosidekick-r6-db-1a81541c7dbce790** with `{ "name": "physiosidekick-r6-db-1a81541c7dbce790", "primary_location_hint": "weur" }`; original UUID/full creation timestamp persistence; one independent GET by UUID and complete final inventory. Maximum **six requests: five GET, one POST**. `weur` is a best-effort hint, not a residency guarantee. The original Worker remains dark and versionless; there is no SQL, binding, application upload, deployment or logging. A failed original Worker check stops before creation. A collision, unknown ACK, changed ID/time or incomplete pagination stops without retry, name adoption or deletion.

**C — Retention and bounded read-only recovery.** Approve retaining the successfully acknowledged/independently verified D1 **unbound**, alongside the same dark Worker, for the next separately approved stage. Manual retention/handover review stays **14 December 16:54 GMT**; no automatic delete/recreate. New creation window **15 minutes**; one conditional owner-operated recovery readback within the **same original 30 minutes**, with at most **four GETs**, zero writes, only when the durable original ACK exists. Request an instruction after a hold; never automatically run recovery or rerun creation. Unknown ACK means manual review, with no adoption/deletion. Cleanup is not executed or automatically approved by C: full dependency review and a fresh narrowly scoped deletion decision are still required. No older Worker window is renewed.

The existing retained Workers credential's owner-approved expiry remains **13 December**; default OAuth and the two older read-token sunset arrangements stay untouched. No extension, extra login or automatic revocation. This package's absolute execution/readback sunset is **13 December 23:59 GMT**, so start **before 23:29 GMT**. After that, stop for an expiry/handover decision; do not create another credential or alter a deadline on your own. No credentials are needed to retain resources.

## 4. Exact creation command — HELD until Mac check and A/B/C approval

Run once only after all above gates, using the reviewed package. It starts a new immutable private window before hidden prompts. First enter the existing isolated Workers token; second the new D1 token. Tokens are passed only through a local anonymous pipe, not env/argv. Existing Node/OS trust remains an assumption; hidden input is not a claim of guaranteed memory erasure.

```bash
/bin/bash --noprofile --norc -p -c '
set +x +v
set -eu
stop(){ builtin printf "%s\n" "STOP: D1 owner entry verification held; no credentials requested. Do not retry." >&2; exit 1; }
for key in "${!NODE_@}" "${!CLOUDFLARE_@}" "${!CF_@}" "${!WRANGLER_@}" "${!DYLD_@}" "${!LD_@}" "${!PERL@}" "${!PSK_R6_@}" "${!PSK_DARK_@}" "${!PSK_D1_@}"; do [[ -z "$key" ]] || stop; done
for key in BASH_ENV ENV SSL_CERT_FILE SSL_CERT_DIR OPENSSL_CONF OPENSSL_MODULES SSLKEYLOGFILE CURL_CA_BUNDLE REQUESTS_CA_BUNDLE HTTP_PROXY HTTPS_PROXY ALL_PROXY NO_PROXY http_proxy https_proxy all_proxy no_proxy; do [[ ${!key+x} != x ]] || stop; done
h=$(/usr/bin/env -i PATH=/usr/bin:/bin /usr/bin/shasum -a 256 "$1" 2>/dev/null) || stop
[[ ${h%% *} == 81d7b7f4e966f9b54a8ff9b055f6a4a2155ce34f8e89d724cd1f1d2676677b33 ]] || stop
exec /bin/bash --noprofile --norc -p "$1" "$2"
' psk "$HOME/Downloads/PhysioSidekick-R6-D1-Owner-Procedure/Owner/r6-owner-d1-create.sh" --approved-create
```

Expected receipt: `unbound_database_identity_verified`, exact isolated account/Worker, original database UUID/time, independent identity true; five reads/one mutation at most; schema/binding/upload/deployment/logging false. This proves management identity only, not complete schema compatibility or R6 hosted acceptance. Send **only the sanitised receipt**, then revoke the new D1 token through its dashboard token menu → **Revoke/Delete**, confirm that single token, and report revocation. Preserve the resources and private files. No public endpoint has been enabled.

## 5. On a hold

Stop. Preserve `$HOME/PhysioSidekick-R6-Private/retained-d1-1a81541c7dbce790` and both old Worker journal folders. Do not delete/reset files or extend cutoffs. Only the exact ACK UUID may be read back. One owner-operated `--approved-readback` invocation is available under C, but await the instruction after the sanitised hold is reviewed; the same entry command changes only its final action. No automatic recovery, DELETE, SQL or blind POST exists. Token-purpose timer/actual expiry and original readback cutoff all apply; use the earliest. After expiry, fresh approval is required, without resetting/adopting old operation state.

## Verification and preservation

**42 new offline checks pass / zero failures / zero real provider requests**. Initial 38/3 and intermediate 40/1 results and corrections are retained. Original 35 checks, 414 operational executions and 1,065/0/2 application results were not rerun. Complete four-file graph and shell hashes are in the owner manifest and evidence. Zero added Worker bytes; frozen conservative bound **2,786,099 bytes**, **359,629** internal headroom. No R6 rebuild/R7. £0; no application, original/shared account, Sherlock, OPSS or anatomy changes. This package is source and owner-local tooling only; it is not a live execution grant.
