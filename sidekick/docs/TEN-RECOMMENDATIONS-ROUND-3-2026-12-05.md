# PhysioSidekick: ten more improvements, 5 December 2026

These changes are on the development branch. The protected app release
`e8645bc5` was not changed. No account records, customer emails, real
payments, anatomy work or public registration were involved.

| # | Improvement | Evidence and scope |
|---|---|---|
| 1 | Wire the owner privacy inbox to its stable, bounded paging API. | Local UI shows more cases without replacing visible items on a failed read; supports the older API's first-page shape. |
| 2 | Give the owner a way to triage the loaded cases by the app response date. | Default remains all loaded cases. Filter counts are explicit; working dates are not legal advice or an automated response. |
| 3 | Refuse backups with unsupported nested fields rather than stripping them. | Real parser/merge fixture preserves notes and linked CPD when multiple valid copies differ. |
| 4 | Refuse ambiguous backups with duplicate keys, including escaped aliases. | Tests exercise duplicate keys at different levels and supported older-format restores. |
| 5 | Match an exact PubMed or DOI reference pasted into Workspace Search, including formally linked learning records. | Browser-independent actual search module checked against near matches, URL forms and general text. Searches only existing workspace records. |
| 6 | Model independently verified billing recipient provenance. | Fictional QA only: rejects recovery addresses, revoked proof, foreign customers and real destinations. |
| 7 | Recheck notice eligibility when the reviewed draft is approved. | Fictional QA only: blocks revoked, withdrawn, suppressed or already used approvals without sending. |
| 8 | Verify the exact most recently deployed protected source and its compatible rollback locally. | Rebuild and compare both checksums from pinned inputs; does not move traffic. |
| 9 | Make CI exercise the latest release rehearsal and drift checks. | No Cloudflare credentials or release privileges required. |
| 10 | Add a read-only Stripe sandbox launch guard for approved price and portal IDs and their cancellation settings. | Local simulated provider tests; discovery by price amount does not constitute approval. No Stripe calls were made for this round. |

Integrated checks: 605/605 local tests, syntax checks, both builds and both packaged verification suites passed. The existing and latest protected release rehearsals also passed locally.

Useful handovers:
- [Verified e8645bc5 interface release](NEXT-TEN-AND-PROTECTED-APP-2026-12-05.md).
- [Fictional cancellation recipient and eligibility checks](CANCELLATION-RECIPIENT-AND-DELIVERY-GATE-QA.md).
- [Sandbox price and portal contract](stripe-sandbox-launch-contract.md).

The next protected-app deployment needs a deliberate paired review where a
change depends on Worker APIs or additional assets outside the existing
app.js-only lane. The earlier Stripe-to-Gmail sandbox proof still stands;
these fictional checks do not enable production dispatch or remove the
independent reviewer, terms and release gates.
