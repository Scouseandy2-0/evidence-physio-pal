# Main integration request — 4 December 2026

Inspected branch head: 53b8b40a3fb4d1511ce922090abc1a4f0f3dbf7a. Owner now requests
integration into the live/main app. Rollout intent is authorized; the requirement
for full authentication acceptance and safe migration/rollback remains unsatisfied.
Do not ask for generic rollout permission again merely because a prior handover
called it pending. Real delivery approval and personal enrollment remain distinct.

## Integration completed in this checkpoint

The offline operator safeguards and pinned artifact verifier are now connected to
a dedicated GitHub Actions verification workflow on this branch. It uses Node 24,
read-only repository permissions, no credential persistence, no app dependencies,
no provider calls and no deployment job. It runs artifact integrity, operator and
main-promotion tests, and deployment shell syntax checks. npm commands expose the
same verifiers for ordinary release work. No completed device/clinical/export/
Stripe/restore/hosted assistance checks are rerun.

The actual main deployment entry now invokes `check-main-auth-promotion.mjs`
before package installs, credential access or remote changes. It refuses the
current source, missing acceptance evidence and an isolated JSON flag change.
`--check-only` remains TARGET CONFIGURATION verification only, not release approval.
Neither that option nor arbitrary force-like arguments make a release accepted.

The previous shell script contained a wholesale `d1 migrations apply` command
that could reach the rejected 0009 if the old boolean block were later lifted.
That command was removed. The post-backup migration section now stops explicitly
until the separately reviewed, hash-pinned migration runner is implemented. The
current interlock stops much earlier, before any remote access. Do not weaken or
remove either stop as a substitute for accepted release work.

This is release-workflow integration, NOT a runtime deployment. No app handler,
preview setting, database, credential, session or record was changed. The hosted
recipient page remains its previous pinned, closed QA build; SMS is disabled.

## Why main runtime promotion was not performed

The five latest safeguards are offline trusted-operator components. They are not
a live issuer, authenticated callback service, actual continuity inventory or
main-realm authentication build. Copying them into a Worker would not provide
those functions. Current default source also includes the CPU-failing password
candidate. The user's Cloudflare Free and no-safety-block-bypass constraints
exclude deploying that source as a shortcut.

Required next integration remains: atomically couple a reviewed durable issuer
and grant store; establish prior verified independent recipient mappings and
confidential senders; perform approved actual delivery/redemption/cleanup; obtain
complete existing-account continuity evidence; pin a Free-compatible main-realm
candidate and migration journal sequence; accept affected hosted routes/CPU and
same-realm compatible rollback. Do not repeat accepted unrelated QA. See
PASSKEY-RELEASE-GATES-2026-12-04.md for details and previous completed evidence.

## Verification

`node --test tests/passkey-main-promotion.test.js tests/passkey-release-operations.test.js`
passed **10/10**. New tests invoke the ACTUAL deployment shell with check-only and
force-like arguments, confirm early refusal, verify that no wholesale migration
command remains, and exercise a simulated promotion flag change. No remote action
is performed in these tests. Shell syntax and diff checks also pass. GitHub CI
status must be read separately; a saved workflow is not a successful remote run.
