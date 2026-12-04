# Recovery email sender runtime check | 4 December 2026

Status: **not accepted; do not switch the app sender**. The new domain and inbox forwarding acceptance in `new-domain-email-live-2026-12-04.json` still stands. It is not proof that the production Worker credential can send from this address.

- Based on `c00540f950743b7c977b701a81c51b8b79e8b10a`. The live Quick Edit code, 555096 characters, matched the pinned SHA-256 in the diagnostic manifest. Proposed package pasted into the dashboard was read back and matched the package hash.
- Fresh local rerun: 6/6 unit and 4/4 packaged workerd checks passed. The latter used a fictional binding and intercepted transport, not Resend.
- Andrew approved one fixed non-secret test to the established support alias. Cloudflare Quick Edit showed an invocation but no diagnostic output, first from the editor buffer and then after an inactive save with the same package and Resend idempotency key. No matching message appeared in Resend's outbound history or in the forwarded Gmail search. This is an unconfirmed transport attempt, not proof of either acceptance or rejection by Resend.
- Cloudflare saved diagnostic version `c4ab943b`, labelled DO NOT DEPLOY, and confirmed `1f228fd3` remained Active. Editor returned to the active release. No traffic was routed to the diagnostic version; no cron was added. The test handler expires at 23:15 UTC. No sender configuration, keys, database, account recovery records, or passkeys were changed.

Before continuing, check for later Work activity and provider receipt to avoid duplicate sends. Prefer a supported test invocation against the exact runtime-bound credential without deploying the diagnostic to live traffic. Do not treat a new key or connector-only send as proof that the existing binding works. If use of a different release path becomes necessary, agree that path explicitly and pin a compatible rollback first. Leave the existing sender until hosted transport and rollback acceptance.
