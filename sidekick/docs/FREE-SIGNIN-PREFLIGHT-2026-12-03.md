## Latest application evidence — 3 December evening

The probe below is historical feasibility work. Full app integration now has a
45-stage hosted pass on the existing disposable QA target; 42 visible stage CPU
samples were 1–7 ms. See [passkey-app-hosted-r2-2026-12-03.json](passkey-app-hosted-r2-2026-12-03.json)
and [PASSKEY-INTEGRATION-2026-12-03.md](PASSKEY-INTEGRATION-2026-12-03.md).
The r1 legacy-password bootstrap cost 37 ms and was removed from the candidate.
Initial migration proof now uses the active session plus the existing random
emergency recovery code. Main authentication is NOT promoted; real-device,
hosted recovery-resumption and exact main release/migration/rollback gates remain.
No paid upgrade or weak password fallback is accepted. The current disposable
Worker was used for app r2, rather than the earlier public-key-only probe.

# Free-hosting sign-in preflight — 3 December 2026

Owner constraint: keep Cloudflare Free; no paid upgrade until the project is very successful. Existing preview remains the deployed guard-only release, version 99fc31b1-db29-4755-a575-495c74aaf98c. Its 20 local package checks and six anonymous live-origin checks passed. Main credentials/recovery/records remain unchanged; default full-source promotion is blocked while it includes the CPU-failing password candidate.

## Existing email path is not a ready general sign-in service

A read-only check of the already received PhysioSidekick recovery email's sender metadata found the Resend testing domain. No email body/code was needed. Resend documents that this sender is restricted to the account owner's address; verified-domain sending is needed for other recipients. Published Free limits are 100 emails/day and 3,000/month, shared by relevant usage. This is published service capacity, not a readback of the user's current account plan or verified domains. No email, domain, DNS, account or plan was created/changed.

Email alone is not treated as a strong authentication factor. Do not activate email-code-only account access as a shortcut around the password CPU issue. Current owner email recovery remains available under its existing restrictions.

## Public-key feasibility probe

Passkeys are the next engineering candidate: verify public-key signatures rather than perform a costly password KDF. This is a hypothesis about Free-plan feasibility until actual hosted HTTP/CPU evidence exists. No real passkey has been enrolled, no production authentication route has been added, and no app login method has been changed.

The QA probe pins @simplewebauthn/server 14.1.0 and a dependency lock in qa/passkey-runtime. It uses a synthetic ES256 software-authenticator fixture. The generator discards its private key without saving it; committed material is public-key/attestation/assertion test data for a fictional origin. Synthetic UV flags do not prove that Face ID/Touch ID ran on a real device. An attestation-none fixture is not hardware certification.

The standards library accepts valid registration/assertions and rejects wrong origin, challenge, RP ID, missing UV, bad signature, repeated positive counter and wrong ceremony type. The one-use QA browser driver runs each case in a separate actual HTTP invocation, then eight simultaneous assertions and a post-burst assertion. Server-side aggregation is authoritative. Codes expire, are single-use and never grant a real account session. No account schema or real user records are used. Local outbound networking is refused by the verifier.

Local workerd/D1 preflight passed 13 report checks, eight concurrent requests accepted, zero unexpected results. Those 13 checks exclude additional replay/operator-code-clearing/schedule-once assertions, so counts are not cumulative acceptance totals. See public-key-runtime-local-2026-12-03.json. The production dependency audit returned zero reported vulnerabilities at this check; that is not a security certificate. Third-party licence text is retained with the code transport artifact.

Hosted r1 functional preflight passed 13 checks, including all eight simultaneous assertions and a post-burst assertion. The live CPU evidence did NOT close Free-plan capacity acceptance: nine visible samples ranged 1–13 ms; the first registration was 13 ms and the first authentication 10 ms, matched to their job timestamps. The other nine CPU costs were not observed. Do not rely on burst tolerance or call this Free-ready. See public-key-runtime-hosted-r1-2026-12-03.json. No cron was added and the temporary log stream was paused. The next step is reducing cold parser cost while retaining all validation. Historical invocation instructions follow. Deploy only qa/deploy/public-key-qa.mjs to the existing disposable sign-in QA Worker with its existing bindings/secrets. Use the editor's scheduled-event action to issue one short-lived job code; reload the editor after deployment first so its preview uses the new revision. No cron needs to be added. Read the code privately, run the native QA form, collect the server report and real-time invocation CPU/outcome metadata without headers or raw client metadata. Stop/pause the log stream after evidence collection. Main app, Free downgrade rule, anatomy and live billing stay unchanged.

## Later integration gates if the probe passes

A passing cryptographic probe is not a completed login system. Integration still needs server-issued one-use challenges bound to exact RP/origin, account/session/purpose and expiry; race-safe consumption; required UV; credential/account ownership; safe counter updates; recent reauthentication for enrollment/removal; owner recovery; invitation-only onboarding; migration/rollback controls; and real iPhone/Mac enrollment/sign-in. Preserve the existing owner credential and recovery until the owner has personally enrolled and verified the replacement. Do not leave a weak password fallback and claim the whole account is protected by a passkey.

## Primary references

- https://www.w3.org/TR/webauthn-3/
- https://simplewebauthn.dev/docs/packages/server
- https://cheatsheetseries.owasp.org/cheatsheets/Email_Validation_and_Verification_Cheat_Sheet.html
- https://www.ncsc.gov.uk/pdfs/guidance/authentication-methods-choosing-the-right-type.pdf
- https://resend.com/docs/knowledge-base/403-error-resend-dev-domain
- https://resend.com/pricing

## Cold parser optimisation candidate r2

The candidate primes only synchronous CBOR and ASN.1 parser/schema paths at isolate startup using discarded syntax-only dummy bytes. It performs no crypto/I/O, grants no account session, and does not change origin/challenge/RP/UV/signature/counter checks or the standards library. This is an optimisation hypothesis, not evidence of a lower hosted CPU cost. The r1 over-budget samples remain recorded. The real app is unchanged.

### Hosted r2 result

The parser-primed probe passed the same 13 functional report checks; eight simultaneous assertions and the post-burst assertion all completed. Nine visible verification CPU samples were 1–7 ms. Registration's first request was 6 ms and authentication's first request 7 ms, matched by event/job timestamps. Two controller samples were 0/6 ms. No unobserved CPU values are inferred. See public-key-runtime-hosted-r2-2026-12-03.json. This is encouraging sampled performance, not full-app acceptance. A new-version repeat is being prepared to check first-request variability.

### Fresh deployment repeat r3 — completed

The same parser-primed verifier, with a new one-use job revision, was deployed as QA version d4d3eb69 from c1b59aac10301ad5de0f5f5df2318c74a2f1c1e3. All 13 report checks passed again, including eight simultaneous assertions and the post-burst request. Nine visible case CPU samples were 1–3 ms; first registration and first authentication were both 3 ms, matched to the respective D1 job timestamps. Controller POST/GET were 3/0 ms. Only nine of eighteen case traces were visible, even after additional evidence collection; no cost is inferred for the rest. All twenty job rows were consumed with operator codes cleared; the log stream is paused and no cron was added.

This closes the bounded feasibility repeat, not full-app authentication acceptance or public-scale capacity. Main authentication and owner credentials remain unchanged. Next work is a feature-gated app integration on the disposable target, with the integration gates above and total route CPU measured. Preserve the safe guard-only release and block full-source promotion until that separate integration is accepted. See public-key-runtime-hosted-r3-2026-12-03.json and CONTINUE-NEW-THREAD-2026-12-03.md.
