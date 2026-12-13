# Retained Worker and disposable D1: consolidated next decision

13 December 2026. **Offline preparation only. No live approval is implied.** Starting remote independently confirmed at `a79e4ee98bafff2fdd6c7b899fe0fc1f45392c0d`; the accepted Worker creation is not reopened. This supports the existing 32-section programme and does not replace it.

**Subsequent owner execution completed:** [Exact receipt/review](../qa/evidence/r6-owner-d1-verified-2026-12-13.json), source checkpoint **5bf7ad38f70da0a6022bcf4ccc8ea22306815e7e**. D1 **0df2b1a3-a97c-48b8-972d-d5f5e228b332**, original time **2026-12-13T20:35:16.300Z**, five reads/one create, independent UUID identity and final inventory passed; same Worker dark/versionless. Retain D1 unbound with the Worker for **14 December 16:54 GMT** review. No schema/binding/upload/deployment/logging/cleanup approval follows. Temporary D1 permission removal is requested but unconfirmed. Original preparation/held proposal descriptions below are historical where superseded by this accepted receipt; do not rerun creation.

## A — Retained Worker handover

Account **PhysioSidekick R6 Disposable QA**, `09bd718f25630e02eba101377080432a`; Worker **physiosidekick-r6-qa-1a81541c7dbce790**, immutable ID **cdc2d1a425e9463581aaaa04bdcc4d42**; tag `psk-r6-dcc9140c363b371dd6a19697ed32a993`; original creation **2026-12-13T16:54:12.141504Z**. Accepted lifecycle: **retained dark/empty, awaiting separately approved next stage**. Manual retention/handover review remains **14 December 2026, 16:54 GMT**. No automatic deletion/recreation or monitoring task.

`r6-retained-worker-d1-contract.mjs` reuses the reviewed original identity/dark validators while comparing against this original timestamp, rather than requiring this existing resource to be newly created in a later approval window. Every future authorised action must bind account, immutable ID, name, tag and full fractional timestamp, and obtain fresh readback when its stage requires it. Neither old journal nor either historical operation window is modified.

Expected handover receipt: fixed account/Worker ID/original time, exact tag match, dark/empty state, fresh observation and new stage approval hash; `oldWindowsRenewed:false`, `credentialsIncluded:false`. The accepted creation receipt is the baseline, not a substitute for later fresh reads. Wrong identity, version, exposure, metadata or expiry means stop.

## B — Exact-resource permissions

The complete endpoint/permission/residual-authority matrix is `r6-retained-d1-permissions-2026-12-13.json`. All future grants remain **uncreated, unrequested and untested**.

| Operation | Minimum documented route | Boundary / remaining uncertainty |
| --- | --- | --- |
| Exact identity/settings GET | Individual Workers Metadata Read-Only | This Worker only. |
| Version/module readback | Individual Workers Content Read-Only | This Worker only; module-inclusive GET does not list metadata-only. |
| Inactive versions, deployment/rollback, partial settings | Individual Workers Editor | This Worker only. Editor can alter code, bindings, exposure and logging; a local allowlist does not narrow the bearer. |
| Exact Worker deletion, if later needed | Individual Workers Admin | Only this original ID; fresh cleanup approval. Prefer owner dashboard cleanup without creating a new API token where practical. |
| Asset-session initiation | Workers Scripts Write | Endpoint does not list individual roles. Account-wide within **this isolated account only**; no convenience substitution or grant now. |
| Asset file transfer | Provider asset-session JWT | Owner process only, not Work/checker or a general API bearer. |
| D1 metadata list/GET | D1 Metadata Read | Account-wide. Prefer dashboard inspection first. |
| D1 creation/schema write/deletion | D1 Write | Account-wide within the isolated account. No single-database credential isolation is established. |
| D1 SQL SELECT | D1 Read | Account-wide data read; UUID/query restrictions constrain the tool, not the credential. |

Primary endpoint contracts: [identity](https://developers.cloudflare.com/api/workers/methods/get/), [version read](https://developers.cloudflare.com/api/workers/versions/methods/get/), [version upload](https://developers.cloudflare.com/api/workers/versions/methods/create/), [deployment/rollback](https://developers.cloudflare.com/api/workers/deployments/methods/create/), [partial PATCH](https://developers.cloudflare.com/api/workers/methods/edit/), [Worker deletion](https://developers.cloudflare.com/api/workers/methods/delete/), [asset session](https://developers.cloudflare.com/api/workers/assets/upload/methods/create-session/), [D1 metadata](https://developers.cloudflare.com/api/d1/methods/get/), [D1 create](https://developers.cloudflare.com/api/d1/methods/create/), [D1 query](https://developers.cloudflare.com/api/d1/methods/query/), [D1 deletion](https://developers.cloudflare.com/api/d1/methods/delete/).

Use the shortest explicitly reviewed credential expiry sufficient for the approved operation. If the dashboard only offers date granularity, review that actual expiry and residual exposure before any later grant; never silently choose seven days/no expiration. Each new-purpose token is owner-local and revoked when its approved purpose ends. A scope summary receipt contains only permission/resource/expiry, never a token, suffix, raw log or secret binding.

Documented endpoint permissions are not proof of actual resource-role compatibility. The smallest future read probe is one separately approved exact-ID GET with the chosen individual read role. It does not prove write capability. Later, use the first genuinely required sealed inactive-version upload/readback to verify Editor, with `deploy=false`; no throwaway public deployment or settings mutation merely to test permission. Cross-resource D1/asset association under that role is unverified. Failure means stop, not automatic permission escalation.

## C — Owner dashboard capacity inspection accepted

Owner explicitly approved the read-only inspection and supplied the 13 December **19:35 GMT** D1 screenshot for this isolated account, then confirmed **Workers Free**. [Capacity receipt](../qa/evidence/r6-d1-dashboard-capacity-2026-12-13.json): **0/10 databases; 0/5 million daily reads; 0/100,000 daily writes; 0 B/5 GB storage; 0 B-mo metered storage**. No mandatory payment notice is visible. Do not ask the owner to repeat this inspection.

If orientation is needed only: select **PhysioSidekick R6 Disposable QA** in the existing dashboard → **Storage & databases → D1 SQL Database**; **Compute → Workers plans** for plan details. Gate C authorises inspection only, no Create Database, query, token, trial or upgrade.

Free status is owner-confirmed, not an explicit label in that D1 screenshot. This does not establish successful creation admission, complete dependency coverage or a displayed per-database cap. The owner reminded us of **three remaining slots**: saved historical 7/10 relates to the original account and is not a current reservation. Treat three as the conservative planning limit, propose **one** database only (leaving two under that constraint), and do not infer extra cross-account entitlement from the isolated 0/10 screen. Never modify the original shared account.

Published Free limits remain [10 databases / 500 MB per DB / 5 GB account](https://developers.cloudflare.com/d1/platform/limits/) and [5M reads / 100k writes daily](https://developers.cloudflare.com/d1/platform/pricing/). No quota evasion or paid capacity is proposed. All post-inspection credentials/resources remain separately held.

## D — One disposable D1 proposal, held

Exact name **physiosidekick-r6-db-1a81541c7dbce790**, preserving the existing assignment convention. Exact proposed operation:

```http
POST /client/v4/accounts/09bd718f25630e02eba101377080432a/d1/database
```

```json
{"name":"physiosidekick-r6-db-1a81541c7dbce790","primary_location_hint":"weur"}
```

`weur` is a best-effort location hint, not an EU residency guarantee. No new jurisdiction/replication setting or paid requirement is assumed. Minimum D1 Write is owner-local and isolated-account-wide; it can also read/alter/delete other D1 databases in that account. The existing retained Workers token does not grant D1 Write. No credential is requested now.

Prepared sequence after capacity, credential, exact creation and recovery approvals: fresh original Worker identity/zero-version readback; complete empty D1 list; durable non-secret intent/descriptor/source hash; **one** create POST; persist the provider UUID and complete original `created_at`; independent GET by that UUID; complete inventory matching only that UUID/name. D1 is initially **unbound**. New creation authority proposed for 15 minutes, total recovery 30 minutes, with explicit new UTC cutoffs no later than the retention review. This never renews the Worker journals.

Lost/ambiguous ACK: stop, no repeat POST, name adoption or deletion. Missing creation time, reused UUID, wrong account/name/time, collision or inconsistent readback stops the sequence. Schema/binding remain false. Expected receipt contains UUID, original creation timestamp, exact target/name, independent identity match and `schemaExecuted:false`, `bound:false`, `credentialsIncluded:false`.

The pure contract remains frozen. The minimal **owner-only** `r6-owner-d1-create.sh` / `.mjs` adds only this stage, reusing the existing bounded IO, hidden-pipe launcher pattern and exact retained Worker/DB validators. No general privileged adapter or old controller is enabled. Four-file source pins execute before Node or prompts. Immutable private window/execution/intent/ACK/readback files use reviewed O_EXCL/O_NOFOLLOW/0600/fsync mechanics in one new 0700 folder, never either Worker journal. The first failure stops subsequent requests. Creation cannot be replayed. `--check-package` opens no operation, requests no credential and makes no network call.

Normal execution has at most **six requests: five GETs and one exact POST**. One conditionally approved owner-operated readback has at most **four GETs**, only when the durable original ACK exists. No schema, binding, Worker mutation, upload, deployment, logging, SQL, DELETE or OAuth/CLI route exists. Readback preserves original deadlines and never adopts by name. No deletion is automatically authorised, including in the recovery window.

The exact Mac commands, permission summary, expiry/revocation obligations and three separate post-capacity approval decisions are in **`R6-D1-OWNER-EXECUTION-2026-12-13.md`**. Mac package/runtime acceptance and all three approvals remain outstanding. The new purpose window is 15 minutes creation / 30 minutes total readback, bounded by existing credential sunset **13 December 23:59 GMT**; start before **23:29 GMT** so the full window fits. This package holds after that cutoff; no default login, token extension or fresh grant is implied. Retain the acknowledged database unbound with the same dark Worker until the existing **14 December 16:54 GMT** handover review. Never automatically delete/recreate it for the next stage.

Cleanup route: fresh owner-only exact-UUID metadata/creation-proof review and reviewed dependency coverage, then one separately approved DELETE if eligible. Before any binding, the retained Worker should remain versionless; deletion of that Worker is not automatically necessary for unbound D1 cleanup. After binding, detach through a separately approved version change or approved Worker cleanup, then prove no dependencies. D1 GET metadata alone does not prove a complete reverse dependency census. Unknown dependencies or lost deletion ACK means hold/readback only, never repeated deletion. A manual dashboard alternative still requires exact UUID/time ownership review. No automatic DB restoration, DROP or recreation.

## E — Exact fictional schema package

`r6-retained-d1-2026-12-13/schema-manifest.json` pins the existing **11-file baseline and order**, every SQL file, expected SQL definitions, table columns and foreign keys. It contains **14 tables and 12 explicit indexes**. It uses the exact reviewed fixture DDL-projection method; the original migrations run only locally to derive the final schema. It proposes no hosted application migration command.

| Sequence | Artifact | Approval / verification |
| --- | --- | --- |
| 0 | `04-verify-schema.sql` on the newly owned UUID | Separate schema-stage permission; require classified empty user schema. Provider internal objects are not silently filtered; unexpected objects stop for review. |
| 1 | `01-schema.sql` | Exact final baseline DDL only; compare every returned object/SQL hash. |
| 2 | `02-baseline-ledger.sql` | Exact 11 names/order and `fictional-local-seed` marker; `05-verify-ledger.sql` readback. This is fixture bookkeeping, not a claim those migrations ran hosted. |
| 3 | `03-fictional-account.template.sql`, separately parameterised twice | Only `preview-owner` / `r6-fictional-member`, `example.invalid` addresses and reviewed roles. Parameters/private expanded seed hash are not generated yet. |
| 4 | `04`, `05`, `06` verification queries | Exact schema/ledger/two fictional account metadata; never SELECT password hashes/salts or real account data. |

The complete SHA-256 values are in the manifest; manifest file SHA-256 is **7242c5534afe0207075f433bf57f3eb5ed5d0a2a5c3942975096a5f3b2fecd18**. No `0009`, `0012_passkey_assistance`, career preference or billing reliability optional schema is applied. Existing baseline passkey tables from 0010/0011 stay empty/inactive; no authentication activation. Existing career schema/staging approval is not transferred to this candidate.

Use the unchanged reviewed fixture generator later, owner-locally, for confidential fictional account material. Before schema execution approval, bind the exact real UUID and generated private seed hash; the current parameterised template hash does **not** stand in for unknown private parameters. Never put passwords/Cloudflare tokens in this package, Git or chat. No new credential material was generated for this assignment.

Do not assume REST multi-statement atomicity. On failure/unknown ACK, stop subsequent initialization, preserve the last intent and obtain separately approved metadata readback. The tested classifier distinguishes empty/schema-only/ledger-ready/fictional-ready/partial-or-unexpected, but always returns `resumeAuthorised:false`. No blind replay, optional migration or destructive reset. Hosted schema acceptance remains outstanding. Expected receipt reports fixed approved file/seed hashes, identity and match/count flags only.

## F — Closed binding and static assets

Only an acknowledged **and independently verified** future UUID can form `{type:"d1",name:"DB",database_id:UUID}` for the exact retained Worker. Name matching, a create ACK alone, a shared UUID or arbitrary string cannot produce that prepared binding. It is configuration data only: no live binding, version upload or deployment is authorised. Modern version metadata documents `database_id`; deprecated `id` must not become an arbitrary alias override.

Preserve the sealed asset manifest: **68 backing files / 41 protected overlay responses**. File SHA-256 **8de9f66e516ab82f3c4a846fc298d638bd2e6aa9089c1238b44d2af878fbfbfc**; manifest request-body SHA-256 **247d203a1a8bae23da38786c073e0367428a8eb3be2f6571c672751732d294f6**. Use its existing provider-format hash/size entries; do not substitute a truncated SHA-256 or rebuild assets.

The [direct-upload contract](https://developers.cloudflare.com/workers/static-assets/direct-upload/) uses a session-init POST for that exact manifest, private session JWT, exact hash-keyed base64 multipart file buckets and a completion JWT attached to a later version. Both JWT lifetimes are documented as one hour. Empty buckets can already provide the completion token. No arbitrary files, manifest/Worker switch or upload-response-only acceptance. Keep JWTs in owner-process memory/anonymous pipes; never chat, Work/checker, argv, environment, history, Git, persistent diagnostics or receipts. No session, file upload or token was created here.

After separately approved transfer, independently compare the version's exact modules/assets association and protected 68/41 HTTP responses under their later hosted gate. Session JWT expiry can outlast a shorter local window. No supported immediate JWT revocation is established; do not claim revoking the initiating API token cancels those JWTs. Their residual lifetime requires explicit review before asset approval. Asset receipts expose only manifest match, bounded counts, completion-received flag and version identity—never JWTs or secret values.

## G — Remaining hosted prerequisites and integration limits

The accepted isolated controller is still inert-only. It expects Worker creation in its own current window and strict array envelopes, and its cleanup orders Worker removal before D1. It cannot be used unchanged for this retained Worker/observed nullable responses/unbound-D1 cleanup. This assignment provides the narrow retained-identity/database/schema contract, **not a silently activated replacement executor**. Before any hosted run, integrate only the necessary affected controller changes and test those transitions; retain existing successful component evidence.

CPU work is limited to binding the known Worker ID/name into the existing confidential protocol. Version IDs, exact provider Ray/version/individual-CPU projection capability, confidential header treatment and retention remain unverified. Preserve the strict existing projection validators and `x-sidekick-qa-token` safeguards. No logs, aggregate/percentile/latency substitution, observability activation, provider retrieval or calibration occurs. A separately approved two-request private calibration is still a prerequisite; no repeated general CPU research.

### Consolidated status and approval boundary

| Stage | Preparation / actual evidence | Next approval and stop |
| --- | --- | --- |
| A handover | Exact accepted live identity; new offline retained-resource projection tested | Fresh reads only as part of an approved future stage; identity mismatch stops. |
| B permissions | Operation-specific primary-source matrix complete; actual individual-role capability untested | No credential creation/request now; unsupported role or cross-resource failure stops. |
| C capacity | Completed owner inspection; screenshot counters and Free confirmation recorded | Inspection approval consumed. No resource/query/token/payment approval follows. |
| D D1 creation | Owner approved/completed; original UUID/time independently verified, final inventory matched | Retain exact unbound DB; permission close-out pending. No new creation/readback/deletion is requested. |
| E initialization | Exact public SQL/metadata/hash package tested; private seed hash absent | Separate UUID/seed/schema approval; any partial/unknown state stops. |
| F assets/binding | Closed UUID binding and minimum session-role/lifetime assessment | Separate session/upload/version/deployment permissions; secrets or manifest mismatch stops. |
| G hosted R6 | Existing sealed candidate/floor, modules, 68/41 assets and local evidence preserved | Live controller adaptation, confidential CPU capability/calibration and hosted acceptance remain held. |

Accepted preparation verification: **35 pass / zero failures**, local/inert only. The initial manifest-entry negative check produced 34/1 and is retained; direct initialization classification now rechecks the approved manifest pin. No prior 414 operational executions, full app suite or 247-call rehearsal was repeated. All exact R6/floor/source/release evidence and 1,065/0/2 app results are preserved. No application change, R6 rebuild/R7, added Worker bytes, resource mutation, credential use, D1/schema/binding/assets/deployment/logging/public exposure, paid spend, anatomy, Sherlock or OPSS work. Existing isolated size bound **2,786,099**, internal headroom **359,629**. £0; no available Work-allowance counter was invented.

The current bootstrap token remains retained privately with its existing isolated scope and 13 December expiry; no revocation is confirmed. Recommend owner revocation when its separately authorised troubleshooting purpose ends. Do not reuse/extend/broaden/extract/transfer or automatically revoke it. Preserve the two older read-token sunset arrangements and default OAuth.

Minimal owner-execution addition: **42 new focused offline checks pass / zero failures**, with zero real provider calls. First 38/3 and intermediate 40/1 results are retained with corrections explained in `r6-owner-d1-create-review-2026-12-13.json`; neither original 35 nor application regressions were replayed. This is offline execution readiness, not Mac runtime acceptance or genuine D1 capability.
