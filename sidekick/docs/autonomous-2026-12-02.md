> **Current non-anatomy completion pass, 2 December 2026:** [status, evidence and remaining gates](NON-ANATOMY-STATUS.md). Anatomy integration is paused by owner direction. The workflow-checks candidate is tested but not yet deployed; connected Chrome verification of the existing preview is recorded separately.

# PhysioSidekick autonomous continuation — 2 December 2026

This is the current handover for the evening anatomy/recovery batch. It supersedes older branch, deployment and test-count statements in continuation-2026-12-02.md. Preserve V1-COMPLETION.md scope. No public launch, new invitations, purchases, live Stripe operations or independent approvals occurred.

## Source and deployment

- Repository: Scouseandy2-0/evidence-physio-pal; app: sidekick/.
- Branch: fix/email-recovery-20261202-163755. Started at 8004bd058776ee183d6af10ca886cbd985330dc3, verified as remote head before changes. Use the branch's current Git head for the final commit; this file cannot contain the SHA of its own commit.
- Protected preview: https://physiosidekick-preview.theconfidentphysio.workers.dev/ . **Deployed source 8d675a2b6777f9ce1acbaaa289510a175bf4b841**, Worker version **7b370646-4a95-4650-bccd-bc1fe21a69d1**. Evidence: Andrew's uploaded Mac Terminal output, 2 December 2026 around 19:38 UK. The provider dashboard/traffic allocation was not independently inspected.
- The Mac runner passed 338/338 Node tests, dependency audit (zero reported vulnerabilities), syntax, both builds and both packaged checks; exported D1 and locally restore-checked it before deployment; reported no pending migrations and preserved owner workspace hash/revision with both safeguards present.
- All six changed assets uploaded and the Worker triggers deployed. Hosted public security checks passed 19/19. These checks do not prove successful owner login, existing-record rendering, authenticated device acceptance or clinical readiness.
- Private backup/evidence retained on Andrew's Mac at /Users/andrewlockhart/Documents/PhysioSidekick-Backups/20261202T193751Z-8d675a2 . No backup content or account data was copied into GitHub.
- ACCOUNT_MODE=multi, PLUS_BILLING_ENABLED=false and PLUS_MERCHANT_READY=false were reported in the deployment output. No new migration was introduced.
- The Terminal helper's final reference to 2026-12-02-account-reflow was stale wording. The deployed app's expected label is **2026-12-02-anatomy-practice**. The helper message is corrected for future runs; **no redeployment is required for this message/documentation correction**.
- Latest source privacy notice was included in the six uploaded assets; authorised browser rendering remains to be checked. Existing geometry was preserved. The next action is authenticated acceptance, not another deployment.
## Implemented runtime improvements

1. Hide selected structures and restore them within the current regional filter. Persistent per-view hidden state survives selecting a different structure. Isolating a hidden selection makes that selection visible. Reset clears hidden state and filtering.
2. Surrounding-structure visibility and a left lateral camera view, alongside existing orientation/zoom controls. Controls now live in a collapsible section inside the expanded viewer, so they remain reachable while background content is inert. They are display choices, not a claim of verified superficial/deep layers.
3. Multi-touch/pointer cancellation no longer turns the end of a pinch into an unintended structure pick. Physical iPhone behaviour still needs observation.
4. Search/region-scoped text revision exercises: identify from sourced draft attachment/landmark clues, origins, insertions, actions and nerve supply. Identical clues accept all matching names/sides in the selected pool. Missing profiles are excluded, never filled with guesses. Answers retain original source URLs and note version.
5. Explicit reveal before self-rating, Again/Recalled controls, skip, retry-Again pool and end. Repeated ratings cannot inflate the unique-card count. Revealing/skipping cannot count as completion. Ratings are local to this practice session; navigation/reload can discard them. No workspace record, learning time, CPD credit or competence is generated. Persistent spaced repetition remains a separate open task.
6. Recovery trims only surrounding whitespace; internal whitespace still fails strict token validation. Code fields disable autocapitalisation/spellcheck and explain expiry. Errors give usable next steps without disclosing account existence.
7. Recovery setup/saved-code screens link back to /#account-settings, which opens the account dialog in the same browser. Reviewer sessions remain unable to generate owner recovery codes. No real password/code/email/session was changed or consumed.
8. Source privacy notice v2026-12-02.1 distinguishes direct Cloudflare preview accounts from Sites platform sign-in, describes salted password hashes/hashed tokens, owner-only Resend delivery and expiry versus deletion. Supplier register now separates direct Cloudflare and Resend. Contracts/retention/transfers remain unverified; the revised privacy asset was uploaded in the confirmed deployment; authenticated rendering remains to be checked.

App label: 2026-12-02-anatomy-practice. Blue branding and PhysioSidekick+ naming are retained.

## Anatomy assets: measured progress and limitations

The official DBCLS licence and download pages were reopened on 2 December. The official database licence states CC BY 4.0 and requires the specified DBCLS attribution. Existing 3.0/OrganUI assets retain their separate CC BY-SA 2.1 Japan terms; no relicensing occurred.

The official IS-A ZIP was downloaded because the new conversion/QC experiment needs actual geometry. Its SHA-256 matches the existing audited value ac7d9ab0b3d75b4c75445f0f39e3782f309bbb321d2191f449773107ae504793. This is not another group-header-only coverage inference.

New tools:

- scripts/build-bodyparts3d-candidate.py: checksum-pinned OBJ-to-indexed-GLB trial, area-weighted normals, float32 packing and a single explicit (x,z,-y)*0.001 transform. No per-mesh centring, decimation or inferred individual-side/head labels. Default output includes manifest, attribution and a blank independent-review CSV. It refuses runtime web output and existing output directories.
- --audit-only: assesses every candidate element without publishing GLBs. Failed meshes remain failed; there is no silent repair or omission.
- scripts/check-bodyparts3d-candidate.mjs: real Three.js GLTFLoader round-trip, hashes, vertex/index counts, finite normals and transformed bounds.

Results:

| Trial | Result | Limit |
|---|---|---|
| Six selections: right femur/humerus, deltoid, supraspinatus, gastrocnemius, soleus | 16 distinct elements; 3,072,210 source bytes → 1,222,664 GLB bytes; 16/16 loader checks | Candidate only; not imported or independently reviewed |
| All 593 previously mapped candidate elements | 592 pass strict packing; one rejected | FJ3199, ethmoid-bone: zero-area source triangle; full replacement blocked |
| Accepted 592 elements | 196,261,067 OBJ bytes → 74,183,216 GLB bytes | Aggregate payload, unsuitable for unconditional phone loading; regional/lazy delivery still needed |
| Maximum coordinate rounding error | 5.958557136587217e-08 in the chosen view units | Numerical metric, not a clinical measurement or accuracy certification |

Full audit, sample manifests and loader results are committed beside this file. Generated binary trials were kept outside runtime/source; the scripts and pinned inputs reproduce them. All source triangles in accepted meshes are retained; recalculated normals and float32 rounding are documented changes.

Current app coverage remains **419 selectable entries: 242 skeletal and 177 grouped muscle entries; 50 skeletal and 46 muscle profiles**. Those counts do not represent independent-side muscles/bones. The 4.0 mapping still has 136/177 muscle groups fully mapped, five partial and 36 unmapped; the packing audit does not resolve those 41 gaps. No nerve mesh, verified muscle layers, new root-level facts, complete atlas or anatomical approval was added. Existing blank 419-entry independent review and six FCP/five student/43-item content packs remain valid and unapproved. No new selectable runtime structure requires a new inventory row.

Reproduce isolated experiments:

```sh
python3 scripts/build-bodyparts3d-candidate.py --archive /private/tmp/isa.zip --output /private/tmp/new-bp3d-trial
node scripts/check-bodyparts3d-candidate.mjs /private/tmp/new-bp3d-trial
python3 scripts/build-bodyparts3d-candidate.py --archive /private/tmp/isa.zip --output /private/tmp/new-packing-report.json --audit-only
```

Download only from the pinned official URL in bodyparts3d-isa-crosswalk-2026-12-02.json; never treat a checksum match as clinical review.

## Verification

- Node tests: **338/338**, including account isolation, workspace, billing mock contracts and new revision/visibility/recovery regressions.
- Python tests: **6/6**, including GLB header/shared-transform, negative OBJ indices and rejection of invalid/zero-area/polygon geometry.
- Syntax, production build, preview build and both packaged Worker checks pass. Dependency audit: zero reported vulnerabilities. Protected-preview configuration check passes.
- New real local Chromium anatomy run: verified model loading; recall/reveal/rating/retry; hide/restore/isolate/context/left view; mobile expansion/Escape; no uncaught page errors. Nine 320/768/1280px × 100/150/200% root-text states have no tested axe violations or document overflow. See anatomy-browser-2026-12-02.json. Software Chromium is not iPhone/iPad acceptance or an anatomical assessment.
- Existing broader automated accessibility matrix: **66/66** states without selected axe violations, overflow or page errors. Native sign-in forms: **6/6**. Safari/VoiceOver/manual WCAG remain unverified.
- Public hosted checks: **19/19** on the unchanged deployed preview. No authenticated hosted acceptance was attempted.
- Content links rechecked: **19/21 reachable**. PubMed help timed out; PMC7905504 returned HTTP 203/browser-check content and remains content-unverified. Availability is not currency, substantive source verification or independent clinical approval. Existing draft educational wording was not upgraded to approved status.

## Remaining work in priority order

1. Deployment is complete as recorded above. Confirm provider traffic allocation and the 2026-12-02-anatomy-practice app label when an authorised session is available. With the existing owner session check records/save/reload and Security & Recovery rendering. Never reset/consume a real recovery code for testing.
2. Test on actual Mac Safari and iPhone/iPad: sign-in after fresh page load, code navigation in the same browser, VoiceOver selection/focus, enlarged text, toolbar scrolling, pinch/cancel and recovery from a dropped connection. Chromium did not reproduce a connection drop; Safari-specific cause remains unproven.
3. Resolve the 4.0 ethmoid zero-area face with a reviewable repair policy (preserve original hash and report any removed faces), 41 incomplete muscle mappings, constituent names/laterality, alignment and surface review. Add region-based/lazy delivery only after small-structure and real-device benchmarks. Do not force a complete atlas claim from current mappings.
4. Expand reference records only after reading reliable permitted sources; verify root levels, variants, relationships and per-side/head distinctions. Independent reviewer names/decisions/corrections must remain human supplied. Identity exercises currently include only sourced profiles.
5. If persistent anatomy revision is implemented, extend the existing source schema/export path deliberately; it currently expects a saved-paper source. Do not fabricate a PubMed record for anatomical notes. Keep self-ratings separate from CPD time.
6. Obtain named independent anatomy and educational reviewers for the existing workbooks. Check all clinical wording, references and corrections, then document version/scope/date. No new human approval is implied.
7. Real Stripe sandbox matrix once isolated credentials exist; preserve PLUS_BILLING_ENABLED=false and PLUS_MERCHANT_READY=false. Existing mock lifecycle/webhook checks pass. Live account/prices/subscriptions were untouched.
8. Verify ICO confirmation/status privately, direct Cloudflare/Resend/mailbox contract and transfer applicability, supplier log/backup retention/deletion, restore/rights/complaints exercises and independent security review. Source notices are drafts, not legal certification. Do not import Sherlock supplier approvals.
9. Future general-user recovery preparation: use the existing owner flow only as a preview foundation. Before any new recovery endpoint, design verified-email binding, neutral request responses, per-account/IP quotas, short-lived single-use hashed tokens, atomic password/reset invalidation and session revocation, provider idempotency and delivery-failure handling. Test concurrent use, disabled/deleted accounts, timing/enumeration, cross-origin requests, forwarded/expired codes and provider outages with disposable accounts. Keep registration and general delivery closed until identity, mail-domain/DKIM/SPF/DMARC, bounce/complaint handling, key scope/rotation, log redaction, DPA/retention and abuse evidence pass. No paid email/domain purchase is authorised by this work.
10. Public/paid release stays HOLD, May 2027 earliest per the prior owner decision and only after the fixed V1, independent security/content/device, commercial and owner-release gates. No costs incurred or purchases needed for this batch.

## Next-session prompt

Continue Scouseandy2-0/evidence-physio-pal on fix/email-recovery-20261202-163755. Read sidekick/docs/autonomous-2026-12-02.md and current git log before editing. Preserve newer changes, the preview gate, owner identity/recovery, existing records, draft review status and disabled billing. Deployment of source 8d675a2 as version 7b370646-4a95-4650-bccd-bc1fe21a69d1 is evidenced by the Mac runner; first complete authenticated acceptance and verify any later provider changes. Next prioritise the explicit 4.0 geometry/mapping/device blockers and actual Safari/VoiceOver acceptance; do not repeat the header-only coverage audit. Work autonomously through safe source/test improvements, commit/push, and use only the guarded preview runner. No public launch, purchases, real charges, real-code consumption or fabricated review evidence.


## MacBook footer follow-up

Andrew reported uneven bottom links after the successful deployment. The footer now has a separate upgrade/tagline row and a labelled navigation grid. Buttons and anchors share display, alignment, line height, spacing and minimum 44px targets; long labels and the upgrade button can wrap within the viewport. Existing IDs/actions are retained. Source changes are **not yet deployed**; the confirmed live source remains 8d675a2/version 7b370646 until the next guarded preview deployment.

Validation: 338/338 existing Node tests pass; both builds and packaged checks pass. Local Chromium visual inspection and eight 320/390/1280/1440px × 100/200% text checks found aligned footer rows, no footer overflow and no selected footer axe violations. Actual Safari still needs acceptance. See footer-layout-2026-12-02.json. These checks also exposed separate Overview horizontal overflow at 320/390px with 200% root text, involving topic rows and mobile navigation outside the footer; that broader defect remains open and must not be described as a full-page accessibility pass. No new regression tests were written for this cosmetic layout change.
