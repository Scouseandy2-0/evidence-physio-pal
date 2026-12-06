# MacBook · one private Cloudflare QA session

**Do not execute the hosted phase until you approve the precise scope
below.** This is an isolated release check, not a deployment to the main
preview. No app registration, production secrets, customer records,
provider payments, billing, public beta or anatomy.

## One approval

Approve a single short-lived Cloudflare fixture in the verified Project
Sherlock account: **one newly named Worker and one newly named D1**, fresh
fictional accounts and records, two protected versions on that same QA
Worker, then removal of those exact new resources. The temporary
workers.dev address is reachable only as an HTTP 404 without an
operator-only secret. Preview/alias URLs stay off. Requests that pass
the operator guard still need the app's gate and login. The guard
expires after 30 minutes even if teardown cannot complete. The main
preview, original QA Worker, original D1 and all their credentials are
excluded as write targets. Continue only within the existing free plan.

This is public DNS, **not** public app access. Do not approve this method
if the requirement is that no temporary Internet-routable hostname
exist at all. Do not weaken the app gate or change a zone or Access
policy to make it work.

The [Cloudflare script subdomain API](https://developers.cloudflare.com/api/resources/workers/subresources/scripts/subresources/subdomain/)
is used to start dark, enable only the gated staging hostname, and
return it to dark. [Versions do not roll back D1](https://developers.cloudflare.com/workers/versions-and-deployments/).
Both versions here use exactly the same new DB.

## 1. Exact local preflight

Use your usual private GitHub sign-in and Node 24.22.3. The committed
source is the handover containing this file. Use the full SHA shown on
GitHub for that handover, not a short ID. No GitHub, Cloudflare or Stripe
secret ever belongs in a terminal command, chat or shared transcript.

```bash
bash <<'BASH'
set -euo pipefail
umask 077
branch=fix/email-recovery-20261202-163755
[[ "$(node -v)" == v24.22.3 ]] || { echo 'STOP: Node 24.22.3 is required.'; exit 1; }
read -r -p 'Verified handover commit (full 40-character GitHub SHA): ' expected </dev/tty
[[ "$expected" =~ ^[a-f0-9]{40}$ ]] || { echo 'STOP: invalid Git SHA.'; exit 1; }
work="$(mktemp -d "${TMPDIR:-/tmp}/sidekick-private-qa.XXXXXXXX")"
git clone --quiet --single-branch --branch "$branch" \
  https://github.com/Scouseandy2-0/evidence-physio-pal.git "$work/repo"
[[ "$(git -C "$work/repo" rev-parse HEAD)" == "$expected" ]] ||
  { echo 'STOP: branch moved. Do not substitute another pin.'; exit 1; }
cd "$work/repo/sidekick"
bash scripts/prepare-mac-private-beta.sh --build-protected-qa
printf 'Local stage ready. Keep this private path: %s\n' "$work"
BASH
```

Expect **CANDIDATE PASSED**, **ROLLBACK PASSED**, and
**LOCAL PROTECTED QA PREFLIGHT PASSED**. These are not hosted
results. This phase validates the independent protected Worker and assets.
The separate Sites bundle is not built, read or uploaded by this path;
its full release pin remains enforced by the separate full validator. The app bytes are unchanged from `e989df2520c993fc498a8794a646c5bdd7cb4197`.
The compatible source floor is `bb06f494c52ab5e08174e1f3f94a1587610bacb1`:
its pinned Worker is byte-identical, but the older frontend assets
differ and are independently verified. The export script and notices are
lockfile-generated; the export bytes match the historical pin. Do not
roll back to the incumbent based on the result. Cloudflare assigns the
two distinct temporary version IDs only during the approved run.

## 2. Hosted QA, rollback and cleanup (one command after approval)

Use an expiring account-specific Cloudflare API token restricted to the
Project Sherlock account, with account read access and **Workers Scripts
Write** and **D1 Write** only as needed by the approved operation. A
restricted account token is needed because Wrangler's signed-in
readback does not let this script verify and close the route through
the Cloudflare API. Never use a global API key, write permission on any
other account or a token with billing/zone access. On expiry or failed
scope check, stop; do not substitute wider credentials. Keep this in
your own Mac Terminal. Do not share the token after this run.

```bash
bash <<'BASH'
set +x
set -euo pipefail
umask 077
read -r -p 'Private folder printed by phase 1: ' work </dev/tty
[[ -d "$work/repo/sidekick" ]] || { echo 'STOP: bad local folder.'; exit 1; }
cd "$work/repo/sidekick"
read -r -p 'Same verified GitHub handover SHA as phase 1: ' expected </dev/tty
[[ "$expected" =~ ^[a-f0-9]{40}$ && "$(git rev-parse HEAD)" == "$expected" &&
   -z "$(git status --porcelain --untracked-files=normal)" ]] ||
  { echo 'STOP: different or modified checkout.'; exit 1; }
read -r -p 'Confirm one temporary Worker and one temporary D1 on Free (type QA ONLY): ' answer </dev/tty
[[ "$answer" == 'QA ONLY' ]] || { echo 'STOP: not authorised.'; exit 1; }
read -r -s -p 'Restricted expiring Cloudflare API token (hidden): ' CLOUDFLARE_API_TOKEN </dev/tty
printf '\n'
export CLOUDFLARE_API_TOKEN
trap 'unset CLOUDFLARE_API_TOKEN' EXIT
node scripts/run-mac-private-beta-hosted.mjs --approve-one-fresh-worker-and-d1 "$work/hosted-run"
BASH
```

The script:
1. Reads the exact account, checks the incumbent is `49165ebf` at
   100%, confirms the random Worker name is unused, checks an unused
   D1 slot against the free limit and runs both unbundled preflights.
   Before this stage passes **nothing remote is created**.
2. Seeds just the new D1 with a known schema and fictional workspaces.
   Uploads with routes disabled. Checks version readback for runtime
   `2026-11-30`, no compatibility flags, exactly one new D1, protected
   assets, a dedicated rate limiter, and only the three newly generated
   fixture secrets. No release flags or production credentials are
   imported. Only then opens the operator-gated hostname.
3. Verifies unauthenticated 404s, app-gate 401/no-store, signed-in asset
   hashes, legacy login, account isolation, blocked public registration,
   no new DOI saves, stale-write protection and backup deduplication.
   Generates PDF and Word locally from the verified delivered export
   asset and fictional workspace. This is not browser/device acceptance.
4. Swaps only the disposable version, compares older signed-in asset
   hashes, and proves the same teaching, revision, DOI and CPD records
   survive on the existing fictional D1. No schema rollback or restore.
5. Disables the route and version URLs, verifies darkness, removes the
   exact new Worker (not forced), then matches the new D1 name and UUID
   before deleting it. Rechecks main at 100% and writes the local
   `hosted-run/redacted-result.json`. Revoke the operator token locally
   when the run or any cleanup is complete.

**Pass:** `PROTECTED QA COMPLETE: rollback and cleanup verified; main preview unchanged.`
**Stop:** any other result. No retry after incomplete cleanup. Use only
the exact temporary names in the redacted receipt to reconcile the
known attempt; never provide a credential, log or raw readback in chat.
Do not treat HTTP 404 from the app gate as a successful 401 test.
If a target or removal cannot be proved, the script reports it and
does not guess. Do not promote to main even after a pass.

## Stripe decision: excluded from this session

The named PhysioSidekick sandbox was validated historically, but its
current access and a compatible, separately signed test-clock handler
have not been verified. The old hosted sandbox runner is not proof for
this exact failed-renewal/expiry scenario and is not coupled to the
private QA Worker. The available connected Stripe identity was live.
No Stripe CLI command, key, external endpoint, test clock, or billing
change is part of this session. Match the pinned sandbox and verify a
separate private signed handler before [running that distinct check](STRIPE-TEST-ONLY-LIFECYCLE-HANDOFF-2026-12-06.md).
