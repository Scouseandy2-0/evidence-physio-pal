# Current private beta package: offline evidence contract

This is preparation, not a hosted pass, promotion request or deployment
script. The [consolidated checkpoint](CONSOLIDATED-LAUNCH-GATES-2026-12-06.md)
remains the source of truth and holds the sole owner action list. The old
`NON-ANATOMY-HOSTED-QA-RUNBOOK` and its operator script apply to their
earlier sealed package, not to these bytes. Do not run that old script
for the current package. There was no Cloudflare call or supplier change.

## Reproduce the local package

Use Node 24.22.3 and a fresh Git checkout with a real local `node_modules`
directory from the lockfile. Do not link dependencies across checkouts.
The previous build receipt was made with linked dependencies and did not
match a clean installation. Every pinned source and frontend asset still
matched. The two bundled Workers were the only mismatches. Two separate
clean installs matched one another byte for byte. The earlier manifest
remains historical; the new manifest pins the reproducible clean build.

From `sidekick/`:

```sh
npm ci --no-audit --no-fund
npm run check
npm run build
npm run build:preview
node scripts/verify-private-beta-candidate.mjs --hosted-preflight
node scripts/check-built-preview.mjs
node --test tests/private-beta-qa-receipt.test.js
```

The existing Workerd/Chromium harness has a
`--private-beta-hosted-preflight` mode for this exact clean output. Use
the existing Node/Playwright/Miniflare dependency paths described in
[the local runbook](NON-ANATOMY-LAUNCH-RESUME-2026-12-06.md). Its password
upgrade flag is off in the **local fictional** fixture; this is not a
new recommendation to change the protected preview's authentication.
An eventual hosted runner must first compare explicitly approved
incumbent settings and exact bindings. A connection, deployment, traffic
change, billing activation or test participant invitation is not implied
by these steps.

## Optional local fixture check

After verifying the clean pins, run
`node scripts/check-private-beta-local-fixture.mjs`. It builds and
removes a disposable local fixture, checks both fictional accounts and
compares the ten protected app asset hashes. To inspect the generated
files separately, use
`node scripts/prepare-private-beta-local-fixture.mjs "$(mktemp -d)/fixture"`.
The destination must not exist. The fixture does not contain deployment
configuration, provider keys or credentials. It accepts only its reserved
`.invalid` origin and an explicit local-only binding, not the real
preview or a hosted services URL. The existing credentials and database
must never be mounted into it. This is not the forthcoming operator's
approved hosted-stage package.

## Gate an eventual authorised disposable run

Preflight, active testing, and teardown are three separate checks. For
an authorised run only, capture redacted evidence from the chosen
throwaway fixture and independent deployment readbacks:

1. **Before:** confirm the protected incumbent still serves 100%, the
   previously approved QA Worker is offline and specifically identified,
   there is capacity to use a uniquely named fictional temporary D1, and
   there are no public/custom routes or version preview URLs. Reconcile
   any changed incumbent or settings first; do not repin blindly.
2. **Active:** verify the intended upload hash and deployment version,
   signed-out 401 with no-store and signed-in 200 with no-store and exact
   expected hashes. A 404 while the fixture should be active is not
   evidence of protection. Use two fictional accounts for isolation and
   logout, approved login, retained typed DOI record edits, rejection of
   new typed DOI attachments and stale workspace saves, repeat backup
   and filtered PDF/Word. Typing a DOI does not grant access to a paper.
3. **Disposable rollback:** verify the approved DOI-compatible version at
   100% with the same fictional D1; confirm the saved DOI workspace and
   account isolation are unchanged without any database restore.
4. **After:** confirm the QA route is offline over HTTP and in control
   plane settings, temporary D1 absent, original QA D1 unchanged, and
   incumbent still serves 100%. Never delete a database on uncertain
   identity or while a QA route remains live. Report incomplete cleanup
   as a blocker and do not start another run.

An operator can validate a redacted JSON summary **offline** with:

```sh
node scripts/check-private-beta-qa-receipt.mjs --template > redacted-receipt.json
# Fill with observed data, then:
node scripts/check-private-beta-qa-receipt.mjs redacted-receipt.json
```

The fields and a fictional example generator are defined in
[`tests/private-beta-qa-receipt.test.js`](../tests/private-beta-qa-receipt.test.js).
The contract recomputes no hosted facts: the operator must collect each
observation from the authorised run. Never fill fields by assumption or
use the synthetic fixture as a real receipt. Only status codes, hashes,
fixture identities and booleans belong in the summary. Do not include
headers, cookies, credentials, database contents or users' identifiers.
Successful validation says `receiptContractSatisfied:true`,
`independentlyVerifiedHosted:false` and `deploymentAllowed:false`.
Actual sign-off, approval and standalone Mac/iPhone acceptance remain
separate. No cost was incurred.
