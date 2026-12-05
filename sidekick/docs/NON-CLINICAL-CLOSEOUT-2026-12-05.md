# PhysioSidekick: remaining non-clinical work

This checkpoint excludes the clinical question review, anatomy and Stripe.
It does not open registration, enable payments or approve a wider release.

## Done; do not repeat
- The protected preview's last recorded deployment is
  [e7de026e](PROTECTED-KNEE-COPY-HANDOVER-2026-12-05.md), with confirmed
  signed-in content readback. Its rollback is `4abd765a`. The current
  [development checkpoint](NEXT-TWENTY-5-2026-12-05.md) has separate local
  checks, including 771 tests; it is not what is serving traffic.
- The [separate tester walkthrough](REVIEWER-HANDOVER-2026-12-05.md) passed
  invite acceptance, individual sign-in, sign-out and fictional reflection
  persistence. Existing device and export results remain valid for their
  recorded versions and scope. No repeat walkthrough needed.
- The reviewer pack records 95 targeted local security checks, six ordinary
  hosted read-only checks and no reported npm advisories in the audit.
  This evidence is prepared for a reviewer; it is not independent approval.

## Ready locally: narrowly scoped CPD update

Packed the newer CPD search, consistent review-date filtering, matched
appraisal notes, printable jump links and Word heading improvements as one
two-asset candidate. No other development changes are included. The Worker
prefix matches the exact archived `e7de026e` source and the candidate appends
only the [pinned CPD appendix](../release/cpd-pair-2026-12-05/appendix.txt).
See the [byte manifest](../release/cpd-pair-2026-12-05/manifest.json).

- Passed candidate syntax check, 32 exact-script checks across the candidate
  and incumbent in local Workerd with fictional D1 and sessions, and 26
  focused CPD/export tests. The fixture feeds the exact expected prior CPD
  response bytes, not a new hosted authenticated observation.
- Only a same-origin authorized no-store JavaScript GET for the two pinned
  assets can change. Input drift is returned unchanged. The candidate does
  not change login, workspace storage, backend, settings, data, schema,
  clinical content, billing, or anatomy. No Cloudflare write was made.
- To reproduce the Worker, follow the kneecopy receipt to reconstruct
  `e7de026e`, verify the incumbent SHA in the CPD manifest, then append only
  the byte-exact CPD appendix. Verify the candidate SHA before staging.
- Keep both assets together. **Before any promotion**, freshly verify the
  live active version, compatible rollback, saved candidate bytes and both
  signed-in before-asset hashes. Do not use the development build in place of
  live evidence. After promotion verify both signed-in after-asset hashes
  and signed-out protections. If either fails, restore only the compatible
  prior Worker `e7de026e`; do not restore D1. This candidate is not deployed.

## Still requires a human decision
- **Wider access:** a qualified independent security reviewer must assess the
  exact intended build and setup. The owner and pilot evidence retain their
  narrower scopes. No outreach, purchase or independent decision took place.
- **Privacy and support:** the owner must confirm the public-facing privacy
  and support arrangements against actual account operations, provider
  retention, data request handling and support contact before widening
  access. The [supplier notes](EMAIL-SUPPLIER-ACCOUNT-EVIDENCE-2026-12-04.md)
  and [data and support record](DATA-AND-SUPPORT.md) already capture the facts
  available for review; do not present these as approval for wider use.
- **Pilot closeout:** the temporary test account and environment can be
  retired once the owner confirms it is no longer needed. Verify the exact
  separate resources first; do not change the main preview or its records.
  No test resource was removed as part of this checkpoint.
- **Accessibility:** existing real-device results stand. A release affecting
  focus or announcements should get a narrow real-device check, not a
  repeat of the completed pilot. No broad accessibility sign-off is claimed.

Keep the protected preview private. No new recurring QA or outreach is needed
to wait for these decisions.
