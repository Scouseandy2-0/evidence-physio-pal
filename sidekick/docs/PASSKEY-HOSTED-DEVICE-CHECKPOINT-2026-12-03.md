# Passkey hosted recovery and real-device pilot checkpoint (3 December 2026)

## Verified iPhone acceptance — 23:46:42 UTC

Andrew reported completing the iPhone pilot. The disposable database recorded `passed=true`, device prompts confirmed, one verified sign-in and one verified reauthentication. Enrollment is evidenced by the ensuing verified sign-in using the fictional test credential. A read-only follow-up showed the operator and browser access fields cleared, zero remaining credentials, zero unrevoked sessions and zero remaining challenges for the fixture. This verifies the server-side cleanup only; the iPhone may still display a locally saved test passkey.

Do not repeat the iPhone pilot simply to reconfirm it. This is acceptance on the disposable hostname, not on the main preview, and not separate Mac evidence. The main release gates below still apply.

## Verified hosted recovery

The existing disposable sign-in QA Worker was already on version `cb69883a`. Its active editor showed the recovery-resume revision and the same 773,144-character bundle length as the pinned recovery artifact in `f42e184480bf966de93a2e79d1e78254eea01f28`. No duplicate job was started. The existing disposable D1 receipt for `passkey-recovery-resume-r1`, started 21:39:09 UTC, showed a pass across **21/21 HTTP stages**. The semantic checks passed: the initial response cookie was deliberately dropped, the initial enrollment session was deliberately expired, and recovery resumed without advancing the epoch again. Existing QA accounts, workspaces and sessions and the fixture's legacy credentials/recovery were unchanged. The run's operator and browser access fields were cleared. No per-stage CPU samples were recovered for this run; the earlier 45-stage app r2 CPU measurements remain separate evidence.

## Historical device pilot deployment setup

The existing disposable QA Worker now serves version `2ed20c86` from the pinned `qa/deploy/passkey-device-qa.mjs` at `f42e184480bf966de93a2e79d1e78254eea01f28`. The local SHA-256 matched the manifest, the staged editor reported all 507,718 characters, and the packaged device check passed **8/8** on a synthetic authenticator in a fresh local run. The hosted control page returned 200; anonymous requests to the device session page, account endpoint and root returned 404. No new Worker/database or cron was created. This step did not issue a one-use code or enroll any device.

Historical setup procedure (already completed): arrange a time when Andrew can use a real device. Only then reload the QA editor, use **Schedule once** (no recurring trigger) and retrieve the 30-minute one-use test code privately from the disposable database's `passkey_device_pilots` row for `passkey-real-device-pilot-v1`. Do not paste credentials into chat or commit them. Andrew opens the verified QA control page in his own browser, creates a fictional test passkey, verifies sign-in, verifies again, confirms his own device prompts and finishes. Read back the server receipt and cleanup in the disposable database; do not claim acceptance based only on seeing the page. This run is scoped to the QA hostname.

## Release boundary

The main preview, owner records and live billing were not touched. Cloudflare stays Free; anatomy stays paused. Keep the main source-promotion block and do not apply migration 0009 or use the default source deploy. Exact main realm/policy, migration and compatible rollback acceptance are separate release gates, and real-device QA is not approval to promote. The Free downgrade read/edit/export rule stays unchanged.

The orchestration tests now copy a promotion policy into their stubbed sandbox, and include a test of the unchanged committed promotion block. **22/22** targeted local tests passed across the passkey and deploy-runner suites, including fail-closed maintenance, backup ordering, and no deployment calls under the actual block.
