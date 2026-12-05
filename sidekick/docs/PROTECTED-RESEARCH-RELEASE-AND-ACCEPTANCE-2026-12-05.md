# Protected research release and acceptance

## Backend package: locally verified, not a full preview release

The approved protected Worker reconstructed to the c70efc94 digest. The new builder uses that exact artifact and changes only the two calls inside the already signed-in dispatcher: research and workspace. Reversing the two route substitutions restores the incumbent byte-for-byte. The add-on build fails if any dependency outside its small allowlist enters the graph; existing password, session, recovery and passkey code is not rebuilt. No migration, asset upload, billing or dashboard setting change is part of this artifact. The flags-off artifact forces both OpenAlex and new DOI saves off, even if environment variables say otherwise. The active artifact is for local rehearsal only and additionally refuses both routes without an explicit fictional runtime marker. Neither is approved for upload.

The exact-artifact local Workerd rehearsal logged in using the approved legacy password flow with a fictional account. It denied forged anonymous identity headers, kept ordinary research available after a simulated OpenAlex denial, and locally enforced four/minute and 40/day without filling the live allowance. It preserved saved DOI/appraisal/CPD data byte-for-byte across the flags-off rollback, rejected a destructive save from an older editor, allowed a compatible edit, left the schema unchanged, and kept billing off. 26 HTTP checks plus storage and routing assertions and 25 affected tests passed. Prior hosted provider and DOI rollback results remain valid for their tested fixtures, not this new release package.

## Browser package: hold, do not use the development build

Archive checks recovered and verified expected served fingerprints for app.js, research.js, paper-details.js, workspace-search.js, portfolio.js, sync.js and the generated portfolio export module. The intended changes also touch appraisal.js, learning-documents.js and workspace-data.js; establish their current signed-in hashes and exact bytes privately. Fresh signed-in readback is required for the whole set before promotion, even for files represented in the archive.

A three-way comparison against 1cd57e2 found conflicts in app.js (identity/reset handling), research.js (DOI and URL parsing) and workspace-search.js (identifier reference and filter fields). Taking the development side wholesale would discard earlier approved UI decisions. Even a clean text merge can drop DOI URL support because the branch base and served baseline diverge. The final package must keep the approved existing logic and include the researched changes to discovery, exact identifiers and source labels, access links, browser-only institutional preferences, return focus/state, DOI-only save and sync, appraisal/CPD linking, and filtered PDF/Word exports. Rebuild the export bundle from reconciled source with the existing CPD export fixes. Verify the whole module graph against exact bytes and keep unaffected assets identical. No promotion if any module, binding, asset or origin differs from the accepted release plan.

## Mac operator stages

1. Local commands only, from a fresh checkout at the verified checkpoint and its sidekick directory:

   ```bash
   npm ci --no-audit --no-fund
   node scripts/verify-protected-history.mjs
   node scripts/audit-protected-research-assets.mjs
   node scripts/prepare-protected-research-backend.mjs "$(mktemp -d)/research-backend"
   ```

2. The following commands read Cloudflare metadata only. Use the established Mac Wrangler login; do not change scopes or paste credentials anywhere. Confirm active version and traffic before proceeding; the expected incumbent is c70efc94 at 100%.

   ```bash
   CLOUDFLARE_ACCOUNT_ID=671951196d158c64338d275cbf853653 \
     npx --yes wrangler@4.169.1 deployments list --name physiosidekick-preview --json
   ```

   For the separate QA route and binding, run `bash scripts/check-offline-research-qa.sh --check`. To remove only the temporary OpenAlex secret binding from the latest offline QA Worker version, run `bash scripts/check-offline-research-qa.sh --remove-openalex-key` and verify the prompt names the generated research QA Worker. This does not delete a Worker or D1 database or rotate the free OpenAlex key. Keep the fixture for the next scoped release rehearsal; once no longer needed, independently match both exact IDs and then delete only those disposable resources. Previous version history is not a proof of secret destruction; never reactivate an older QA version.

3. **Stop before upload.** There is no approved write command for the current backend-only package. After the browser package, exact asset capture, and separate acceptance gates pass, stage the sealed flags-off compatible reader as an inactive version, verify readback and bindings with preview URLs disabled, then promote that reader before any DOI writes. Only then stage the separately verified active package. Follow [Cloudflare's version upload and deploy model](https://developers.cloudflare.com/workers/wrangler/commands/workers/#versions-upload) without changing routes, assets bindings, access settings or database. If the candidate fails after DOI activity, roll back to the compatible flags-off release, never the old c70efc94 reader or a D1 restore. Publish exact upload/promotion commands only after the approved artifacts and exact current configuration are known.

## Practical acceptance: one end-to-end journey

Use a fictional account/workspace on a protected disposable candidate, no patient data. Run once on the exact candidate; browser or device results must be labeled as such. Do not repeat completed owner or billing tests outside the affected boundary.

| Step | What to do | Pass evidence |
| --- | --- | --- |
| Gate and login | Open a private window; try a script and the workspace. Then sign in normally with the fixture. | Anonymous script/API denied; approved sign-in works; billing still disabled. |
| Discovery and access | Search a known exact PMID (30061009 can prove identifier lookup) and one broad topic. If OpenAlex is enabled on the test copy, opt in once. Open the source link and return. | Correct record and source labels; no duplicate disguised as a new article. Legitimate full-text links only when supported; library options never claim entitlement. Return retains the previous results and sensible focus. |
| Save and appraise | Save the paper, create a short appraisal recording what was actually read, one finding and a next learning step. Add one synthetic DOI-only reference via the reviewed fixture, not an invented PubMed ID. | One saved reference per intended work; appraisal links to the right record and does not claim full-text review. |
| CPD and continuity | Generate the CPD reflection, add a fictional outcome, reload, and check the saved paper, appraisal and reflection. Use a second fictional entry outside the filter. | Records persist; real source association retained; excluded entry stays out of the filtered preview and exports. |
| PDF and Word | Export the filtered portfolio as PDF and DOCX and open both files. Follow the linked citation without entering credentials. | Included entry, date, linked appraisal and correct DOI/PMID link present; excluded entry absent from both. |
| Failure and rollback | In the mocked test, deny OpenAlex and switch to the normal search. Exercise the change back to compatible flags-off with fictional existing DOI data. | Helpful failure, no retry storm, both caps hold; existing DOI record still reads and exports; older browser cannot overwrite it. No live allowance exhaustion. |

## OpenAlex 503 and other work

The original pre-request 503 is supported by local Workerd reproduction: redirect error mode threw with the existing Worker compatibility date, before outbound I/O. The separate 401/403 from the redirect-fixed hosted build was an upstream denial but its precise cause was not captured. Direct authentication and exact search passed. The final hosted probe with the required key binding passed and went offline; do not attribute the earlier denial to a specific provider policy. Preserve the 40/day and 4/minute caps.

GetFTR remains with the existing reply watch and no new supplier commitments. Institutional access remains link-only (NHS library or MyAthens) with no credential handling, affiliation claim or invented SSO. No new paid source, anatomy asset, educational sign-off or spending was introduced. Keep independently reviewed anatomy and clinical content approval separate from software acceptance.
