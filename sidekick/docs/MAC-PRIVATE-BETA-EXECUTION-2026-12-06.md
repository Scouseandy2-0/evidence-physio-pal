# Mac runbook · exact protected private-beta candidate

**Safe to run now:** the local phase only. **Not ready to run:** hosted
upload, Stripe lifecycle execution or preview promotion. The app bytes
are sealed; the matching hosted adapter and its bindings still require
authorisation and verification. The local fixture deliberately cannot
serve a hosted origin. Neither the old combined QA script, nor any
earlier successful receipt, can stand in for a hosted run of these bytes.

## 1. Local: build the pinned package and prepare empty receipts

Use Node **24.22.3** in your own Mac Terminal and your usual private GitHub
sign-in. Do not paste passwords, recovery codes, access tokens or API
keys into Terminal commands, shell history or chat. Open this procedure
at the exact GitHub checkpoint linked in the handover. Copy the full
commit SHA shown on GitHub for that checkpoint. Run these lines together:

```bash
bash <<'BASH'
set -euo pipefail
umask 077
work="$(mktemp -d "${TMPDIR:-/tmp}/sidekick-beta.XXXXXXXX")"
branch=fix/email-recovery-20261202-163755
read -r -p 'Verified GitHub handover commit (40 hexadecimal characters): ' expected </dev/tty
[[ "$expected" =~ ^[a-f0-9]{40}$ ]] || { echo 'STOP: invalid Git commit.'; exit 1; }
git clone --quiet --single-branch --branch "$branch" \
  https://github.com/Scouseandy2-0/evidence-physio-pal.git "$work/repo"
[[ "$(git -C "$work/repo" rev-parse HEAD)" == "$expected" ]] ||
  { echo 'STOP: GitHub branch moved. Do not deploy or substitute a new pin.'; exit 1; }
cd "$work/repo/sidekick"
bash scripts/prepare-mac-private-beta.sh --build
bash scripts/prepare-mac-private-beta.sh --qa-template > "$work/hosted-receipt.json"
bash scripts/prepare-mac-private-beta.sh --stripe-template > "$work/stripe-receipt.json"
printf 'Private local run folder: %s\n' "$work"
BASH
```

The expected preview Worker SHA-256 is
`253778cfe7adca71b2e59ad8029c40bda24e4601ea47b37078282a68c6bf1723`.
The workspace asset SHA-256 is
`565c92e88dee14deec5ba79d5c1c62f66d471cfb63f4fdbed8632be721a4e25c`.
The [manifest](../release/private-beta-hosted-preflight-2026-12-06.json)
also pins the remaining assets and Worker. Stop on any mismatch.

## 2. Future separately authorised Cloudflare session

- **Read only first.** With the existing authorised Mac Wrangler login,
  confirm the intended Project Sherlock account using the owner’s
  previously verified account ID. Read the incumbent with
  `npx --yes wrangler@4.169.1 deployments status --name physiosidekick-preview --json`.
  Expect `49165ebf-543b-4a10-be51-1a5bab44eb19` at 100%. Confirm the
  current configuration before relying on it. Stop if it differs or
  free-tier room, target identity or access cannot be established.
- **Before any fixture upload:** independently verify an approved
  candidate-specific hosted adapter, exact module bytes, upload target,
  unique temporary fictional D1 name **and** UUID, and rollback version.
  Use the existing approved disposable Worker only. Save its known
  no-route settings separately. Confirm it starts dark. No custom or
  version preview URLs, no public registration, no main D1, no production
  secrets. Do not enable billing, merchant, research, DOI creation,
  preference or authentication pilots. Do not upgrade the free account.
  If the approved adapter, rollback floor or any required binding is
  missing, **stop here**. Do not replace it with the local adapter.
- **On the gated disposable Worker only:** confirm the authenticated
  fixture is reachable and the intended candidate is serving 100%.
  Expect `2026-11-30`, no compatibility flags, password gate and separate
  accounts. Record signed-out 401/no-store and signed-in 200/no-store and
  exact hashes on all ten pinned app assets; 404 in the active phase is
  not a pass. Check legacy sign-in and session-specific logout, two
  fictional accounts isolated, stale write rejected, repeat conflicting
  backup import with no new duplicate, filtered PDF and Word containing
  only the intended fictional records, and existing DOI data readable
  with new typed DOI records rejected. Do not reset real accounts or use
  real records.
- **Check rollback before tearing down:** retain a fictional DOI-bearing
  workspace and unrelated items, then route only the disposable Worker
  to the pre-approved DOI-compatible rollback version at 100%. Compare
  normalised saved records and verify isolation on the *same* temporary
  database. Do not restore D1, wipe data or repoint it. This is separate
  from the older rollback receipt for different bytes. On failure,
  disable the QA route and preserve redacted evidence; the main preview
  must not change.
- **Teardown even on failure:** turn off the QA workers.dev route and
  version preview URLs, and verify no custom routes are attached. Read
  back the settings and confirm the known URL gives 404. Only then
  remove the just-created fictional D1 after matching both its name and
  UUID, and verify absence. Confirm original QA database unchanged and
  main preview still at 100% on the incumbent. If identity or route
  removal is uncertain, stop rather than deleting by guess. Never use a
  wildcard deletion, drop the original DB, or touch main traffic.

## 3. Stripe is a separate test-only operation

The [Stripe procedure](STRIPE-TEST-ONLY-LIFECYCLE-HANDOFF-2026-12-06.md)
uses the existing pinned sandbox, not the available live connection.
Do not run it until the separate test-only signed handler is authorised.
Never connect it to the ordinary preview or supply live credentials.

## 4. Validate observed evidence locally

Fill only actual observations in the files created in phase 1, keeping
them private. No logs, raw headers, IDs for real accounts, secret
values, cookie material or workspace contents. A receipt validator is
not a hosted test. If a check was not observed, leave it blank and hold
release. From the private run folder:

```bash
bash repo/sidekick/scripts/prepare-mac-private-beta.sh --check-qa "$PWD/hosted-receipt.json"
bash repo/sidekick/scripts/prepare-mac-private-beta.sh --check-stripe "$PWD/stripe-receipt.json"
```

Do not promote. See the
[single owner checklist](CONSOLIDATED-LAUNCH-GATES-2026-12-06.md#current-consolidated-owner-action-checklist)
for the remaining steps. The Mac Terminal procedure is not the deferred
physical Mac/iPhone acceptance walkthrough.
