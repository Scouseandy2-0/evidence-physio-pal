# Learning experience, next release and launch gates

## Product review and decisions

| Journey | Existing strength | Main friction and treatment |
| --- | --- | --- |
| Student onboarding | Five starter units, source locations, prompted revision and a sample available on Free. | First learn where review status appears, then follow one source-to-card loop. Use the first unit as a task, not a lesson completion metric or a test of competence. |
| Learning checks | Source reasoning and immediate feedback. | Quiz controls previously disappeared from the tab order after answering and on the next question without a new focus target. Branch now moves focus to feedback then the next question. No new scores or claims. |
| Fictional scenarios | Units and FCP packs distinguish constructed examples from source evidence. | Test source reasoning with an existing fictional example. Do not add more clinical cases or publish draft material as verified. |
| Personal revision | Existing source-linked cards, self-ratings, exports and draft safeguards. | My revision now prioritises sets with “another look” cards, shows latest current rating and attempts on saved cards, and starts that subset without opening and filtering each set. Focus follows card reveal and next card. No new stored tracking or CPD credits. |
| Resource return | Starter units and FCP pack lists already show entitlement and review status. | Browser-only, per-account bookmarks for existing catalogue items reduce repeat navigation. A bookmark does not change eligibility; a previously saved Plus item can still be removed after downgrade. No background network activity. |
| Qualified / FCP | Original sources, editable agendas, paper attachments, review labels, CPD filtering and exports. | Walk through one repeatable journal-club workflow. Use a clear distinction between prepared class time and learning actually logged. Test return to a saved session before adding more templates. |
| Portfolio | Existing collections, follow-ups and filtered exports. | Prefer observed retrieval/export problems to new folder hierarchies. The current personal goal is for the individual, not an HCPC quota ([HCPC CPD standards](https://www.hcpc-uk.org/standards/standards-of-continuing-professional-development/)). |
| Premium / Account | Free and + boundaries, export on downgrade, private account flow. | Lead with what people repeat: reuse a paper in revision, a teaching plan or portfolio. Test whether the plan comparison explains ongoing value and keeps downgrades clear. Watch small-screen navigation, text enlargement, keyboard dialog return and long source labels. Do not start a hosted purchase or recovery run just to increase counts. |

First beta should separate student and qualified workflows without a mandatory
role profile, and not market broad anatomy access as verified. See the
[private beta kit](PRIVATE-BETA-AND-UK-VALIDATION-2026-12-05.md).

## CPD goal: secure cross-device option investigated (not enabled)

Use a separate, flag-off, additive account preferences pilot; do not encode
goal data in institutional preference rows, portfolio exports, workspace
revisions or entitlement. An optional goal is a small enum using the existing
choices, with `null`/clear tombstone, account-scoped foreign key/delete cascade
and positive revision. Legal/account data export includes a stored goal; it
must remain available even while sync is paused. Authentication must use
gateway-injected identity only; reject a stale account ID or cross-origin
write, require JSON and a bounded body and use no-store private responses.
No timed background fetch or analytics. On first enable, explicit one-time
choice “Use this browser's goal on my account” only if account value has never
been set, not on later clears. Compare-and-swap across tabs/devices and offer
reload rather than silently overwriting; no background queued replay after
logout. Preserve browser-only use if offline or disabled, label it honestly
and do not let fallback overwrite an account setting. Verify migration on
new disposable D1 and a populated fictional copy, cascade/export, same-account
two-device conflict, logout/login, no replay, and flag-off rollback without
data loss. Browser bookmarks are deliberately out of scope for first sync.

## Different anatomy options, not adopted

- **Alvar v17**: [Aalto University archive](https://zenodo.org/records/14901199)
  describes 398 separately labelled muscles for electromagnetic dosimetry.
  [The author’s README](https://zenodo.org/records/14901199/files/README.md?download=1)
  identifies the HDF5 model as CC BY-SA 4.0, example code as MIT, and the
  v16 dataset as CC BY-SA 4.0. This is a voxel volume (~2.2 GB), not a
  browser-ready atlas, clinical authority, or proof of attachment fidelity.
  Some muscle tissue remains only in the generic model. Before any use:
  pin exact source and rights, extract one small region's named labels
  offline, preserve credits/change record and distribute derivatives under
  the applicable share-alike licence without extra restrictions, then have
  an independent anatomist compare boundaries, sides, attachments and
  completeness. Benchmark mobile size, load and responsiveness before
  considering integration. No file/model added in this pass.
- **SPL Knee Atlas**: [research project](https://www.openanatomy.org/atlas-pages/atlas-spl-knee.html)
  offers existing regional MRI-derived models including tendons, muscles and
  ligaments under 3D Slicer licence section B. Useful as a candidate for a
  regional comparison; not full-body, and do not import scans or meshes
  before reviewing the actual download's terms and specimen/data permissions.
- **Proto-Aging**: [archive record](https://zenodo.org/records/15100077) lists
  CC BY 4.0 and MRI-derived thigh reconstructions, but source files are
  restricted. Exclude from the free implementation. No request for access.

## Prioritised gates and owners

| Priority | Class | State and next evidence |
| --- | --- | --- |
| P0 | Technical | Protected preview stays at the prior source receipt. Keep the pinned dashboard candidate and research flags unchanged. Branch changes are separate and have no promotion authority. Verify signed-in fictional end-to-end use on real iPhone Safari and Mac; label VoiceOver verification separately. Future candidate needs scoped packaging, runtime parity, staged bytes/config readback and rollback; don't build/deploy mixed dev history for main. |
| P0 | Human review | Ten exact non-anatomy draft items still require independent review and private proof. Hold content pending unresolved source currency/safety, clinical scope and local applicability. Other independent security and anatomy sign-offs are not implied. Use [reviewer intake](CLINICAL-REVIEW-INTAKE-2026-12-05.md) and the existing digest. |
| P0 | Commercial | No launch, charging, or acquisition outreach. Clear IP/insolvency and owner authority, privacy and consumer terms, independent reviews, payment/merchant setup, capacity and support commitments before any go-live decision. |
| P1 | Supplier | GetFTR information enquiry pending; no claimed entitlements. Existing authorised watch, no automated follow-up. OpenAlex 40/day and 4/min cap; Crossref separately 30/day, at least 15 seconds between starts. No programme or quota changes. |
| P1 | Technical | Existing hosted Stripe sandbox tests cover annual Checkout, webhooks, portal and refunds/cancellation. Preserve the guards and downgrade terms. Scope future hosted tests only to changed areas; account management/recovery/support and live activation stay separate. |
| P1 | Product | Run private pilot on an authorised protected candidate, first four observed sessions, then measure second use and price response. Improve actual drop-off before expanding scope. |
| P2 | Technical | CPD goal sync design above, off; anatomy pilot limited to one region after permissions; no new cloud costs or quota changes. |

Payment, supplier contracts, public access and cloud deployment were not
performed. No change to research routes, controls, account schema or user data.

## Verification evidence

The [public source-link audit](content-link-audit-2026-12-05.json) reached
21 of 21 source URLs in the current student and FCP material. This proves
reachability (including redirects), not factual currency or approval. The
10-item exact non-anatomy content inventory digest is unchanged:
`57b77fa437192bed2c81064e06c55ea21334384bf2e8731a9287d4b9ba6dd1aa`.
Review should now compare each draft's section, wording and safety boundary
against the live source, not repeat link pings.

Local tests exercised actual rendered revision/bookmark controls and quiz
focus, stale workspace conflict discard and exact text confirmation before
workspace clear, using fictional records. Two DOM tests also failed on the
incumbent because its dashboard assigns to `select.value`, which LinkeDOM
does not implement as a native browser does; the test fixture now mirrors
the browser setter rather than skipping either assertion or changing the
account controls. Syntax, normal and preview builds, and packaged Worker
checks passed locally. No hosted or physical device evidence for this round.
