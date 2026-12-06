# Exact non-anatomy candidate: protected disposable QA

## Current observed state

Andrew supplied the authenticated Mac Wrangler readback on 6 December 2026: the existing `physiosidekick-preview` is serving **`49165ebf-543b-4a10-be51-1a5bab44eb19` at 100%**. The traffic record is unchanged from the previous rollout. This is confirmation of the incumbent only.

The separate learning/no-atlas candidate is `5bfd5668ad6871337e853b6a7c263565d5fa97d96a7eceb5c97854c4286302db`. Its QA adapter passed local Workerd: ten protected asset hashes, anonymous denials, legacy login, DOI record preservation and real PDF/Word output. A local Wrangler 4.169.1 unbundled dry run reproduced the exact candidate bytes. No Cloudflare writes by Dot.

## Next operator step

Use the copy-paste command in the conversation, with a **full-history** checkout of the pinned runner revision and Node 24. Only run on the already authorised Mac. It runs `bash scripts/run-combined-research-hosted-qa.sh --launch-review` from `sidekick/`.

The runner refuses to proceed on incumbent mismatch, unsafe or missing disposable identity, an exposed QA route, an unrecognised QA provider secret, no available D1 slot, wrong module bytes or runtime mismatch. It uses only the previously approved QA Worker and a new temporary fictional D1, no live account data or API keys. It restores the no-route QA configuration, confirms the QA route returns HTTP 404, removes only the temporary database it identified and confirms the normal protected preview is still at 100% on `49165ebf`. If cleanup stops or fails, report the status and do not start a second run. Do not copy any credentials, logs containing secrets or temporary fixture files into chat.

Expected completion lines (apart from ordinary package-install/runtime output):

```text
LAUNCH REVIEW HOSTED QA PASSED: 10 signed-in asset hashes, 10 denied anonymously, legacy login, DOI protection, PDF and Word.
COMBINED QA ROUTE OFFLINE (HTTP 404).
TEMPORARY QA DATABASE REMOVED. Original QA database unchanged.
MAIN PREVIEW UNCHANGED: 49165ebf at 100%.
```

This is hosted package verification on a disposable Worker, not physical-device acceptance or authorisation to deploy on the existing preview. No live checkout, OpenAlex activation, real account changes, public app launch or additional spend. Treat QA results and cleanup confirmation as separate gates; only proceed to the owner acceptance plan after the verified hosted result.

## Mac compression preflight correction

The first Mac run stopped locally before provisioning: the exact Worker SHA-256 and length matched, but gzip measured 531,942 bytes on that Mac versus 531,069 in the pinned Linux receipt. Only this platform-dependent size estimate is excluded from exact identity comparison. The pinned manifest hash, uncompressed Worker hash and length, app asset hash and flags remain exact, and the locally compressed build must still be below 3 MiB. A local simulated 873-byte gzip variance passed with unchanged Worker hash; an over-limit measurement was rejected. This is a packaging fix, not a new candidate or hosted pass.

## Hosted route readiness follow-up

The next hosted attempt matched the exact module and compatibility runtime, then stopped at an anonymous `research.js` 404 (expected 401). QA shut down and the temporary database was removed; main traffic stayed `49165ebf` at 100%. A 404 is not a passing protection check. [Cloudflare documents rollout propagation](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/), but the single observed response does not establish that propagation caused this result.

The revised disposable verifier permits one bounded wait window (five delays, total 22.5 seconds, per anonymous allowlisted asset) only for unmarked 404 responses. The disposable wrapper labels its own allowlist rejects and candidate-originated 404s, which stop immediately. A 401 is still mandatory; a 200 or other wrong status stops without retry, and login attempts and signed-in checks are unchanged. If a 404 persists after the next run, stop and use its diagnostic instead of repeating deployments. The candidate hash, main version guard, temporary D1 and cleanup policy are unchanged.
