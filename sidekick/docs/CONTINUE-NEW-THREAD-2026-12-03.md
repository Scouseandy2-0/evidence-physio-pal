# Continue PhysioSidekick in a fresh thread

Repository: Scouseandy2-0/evidence-physio-pal
Branch: fix/email-recovery-20261202-163755
App directory: sidekick/

Read docs/DOT-QA-HANDOVER-2026-12-03.md first, then docs/FREE-SIGNIN-PREFLIGHT-2026-12-03.md and docs/public-key-runtime-hosted-r3-2026-12-03.json. Inspect the actual remote branch head and local changes before doing anything. Do not rely on the historical paragraphs below the latest checkpoint as the current deployment state.

## Owner instructions

Continue autonomously with remaining secure sign-in integration and bounded capacity testing on the existing disposable setup. Changes/deployments are authorised within that scope. Keep Cloudflare Free; no upgrades, payments, new provider contracts/accounts or emails. Anatomy paused; live Stripe billing off. Preserve invite-only preview protection, owner credentials/recovery/sessions/records, and the Free downgrade rule: existing over-limit records remain readable/editable/exportable; block additions. Do not repeat completed clinical/device/PDF/Word/Stripe/restore QA. Keep progress updates frequent and checkpoint work; never promise to prevent platform timeouts. Do not request approval already granted.

## Actual main release

Guard-only release 2026-12-03-account-quota-guards is deployed at Worker version 99fc31b1-db29-4755-a575-495c74aaf98c with 100% rollout history. Only migrations 0007/0008 applied, never 0009. Owner credential/recovery/session and workspace metadata comparisons matched. Exact packaged checks passed 20/20 and six anonymous live-origin checks passed. See GUARD-RELEASE-2026-12-03.md and guard-release-deployed/hosted JSON files. The main app remains password-gated. Do not redeploy the default engineering build: it includes an unaccepted expensive password candidate. scripts/deploy-protected-preview.sh and docs/preview-source-promotion.json intentionally block promotion.

## Password / Free plan result

The scrypt N32768/r8/p3 candidate failed actual hosted request CPU checks. Cloudflare Free account shows 10 ms/request; no plan change was made. Main legacy password handling is unchanged. Do not weaken hashing or silently leave a weak password fallback and claim a passkey protects the whole account. Existing Resend recovery sender uses its testing domain, restricted to the owner; general-user email-code sign-in is not ready and email alone is not an adequate shortcut.

## Passkey feasibility completed, integration not done

Pinned @simplewebauthn/server 14.1.0 in qa/passkey-runtime. Synthetic ES256 fixtures only; no real enrollment, account session or main auth route added. QA dependencies/audit isolated from app dependencies. Startup-only synchronous CBOR/ASN.1 parser priming preserves the maintained verifier and all checks.

- r1: 13 functional checks passed, 8/8 simultaneous assertions; first register/auth CPU 13/10 ms, over budget.
- r2 source 995f3b225f0f0bebc6f5c0c837637f4b232b8a39, QA version 58ef11fa: 13 passed, 8/8 concurrent; first register/auth 6/7 ms.
- r3 source c1b59aac10301ad5de0f5f5df2318c74a2f1c1e3, QA version d4d3eb69: fresh-deployment repeat 13 passed, 8/8 concurrent and post-burst successful; first register/auth 3/3 ms. Exact artifact 338285 bytes, SHA256 998ab42a9cdb1b840d8361b066b0b68388b40a057086f65b64383a7883c2d473.
- Only nine of eighteen case CPU traces were visible per run. No missing costs inferred; not public-scale load testing. Synthetic UV does not prove real Face ID/Touch ID.
- All twenty r3 job rows consumed/operator codes cleared. Log stream paused. No cron added. Existing QA_SECRET/bindings unchanged.

## Next implementation work

1. Read current handlers/migrations and prepare a feature-gated passkey integration against the disposable app only. Prefer the maintained verifier and pinned dependencies; no bespoke crypto. Choose/document the stable RP/origin implications before actual enrollment.
2. Implement server-issued random one-use challenges, exact origin/RP checks, expiry, purpose/account/session binding and race-safe consumption; required UV; credential uniqueness/ownership; safe counter handling including synced-authenticator semantics; recent reauthentication for enrollment/removal; session rotation/revocation, invitation-only onboarding, recovery and rollback. Treat each as an app acceptance gate, not satisfied by the fixture probe.
3. Run meaningful negative/race/recovery/session tests and measure total hosted route CPU on Free, including D1/session work and bounded concurrency. Do not rerun completed unrelated QA.
4. Preserve the existing owner password/recovery until the owner personally enrolls and verifies a real passkey. Real device credential creation needs the owner's participation; prepare all independent work first. No main auth promotion until complete app acceptance and safe migration/rollback evidence exist.
5. Keep source-promotion guard active until the unsafe KDF candidate is excluded/replaced and the accepted release is concrete. Record the final next steps in the handover and save changes to GitHub.

## Disposable resources / browser continuation

Existing QA Worker: physiosidekick-signin-qa-8762a559982e. QA D1: physiosidekick-signin-qa-8762a559982e-db, ID 4ba4483b-fd98-4b1b-84d6-269021c1d895. Reuse; do not create another pair. Main database is different: physiosidekick-preview-db; do not use it for tests. Do not touch Project Sherlock despite the account display name.

QA transport artifact is qa/deploy/public-key-qa.mjs. Reload Cloudflare editor after deploy before its Schedule action; otherwise preview can invoke old code. Trigger scheduled event is one-off and does not add a cron. Read execution codes privately from the correct QA database; consume using native same-origin control form. Never publish codes, QA secrets, owner hashes or full invocation traces/client metadata. Use existing provider/browser access if available; discover tools before declaring unavailable. GitHub-backed code/docs remain in this repository.
