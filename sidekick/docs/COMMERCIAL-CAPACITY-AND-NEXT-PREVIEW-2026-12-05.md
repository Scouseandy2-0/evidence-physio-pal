# Commercial capacity and next protected preview
5 December 2026 · estimates, not measured production capacity or a revenue forecast. Existing protected preview stays on 49165ebf until separately authorised. No fees, migrations, credentials, live billing, learner records or public deployment changed.

## Prepared OpenAlex clarification · owner approval required before sending

This is a draft only, based on the official-source tension recorded below; no
supplier was contacted and no terms were accepted. The existing 5/10/20/50/100
capacity calculations and current caps remain unchanged.

**Subject:** Clarification of free API use and CC0 metadata in a subscription education app

Hello OpenAlex team,

We are developing PhysioSidekick, an educational research and professional-learning
app for physiotherapists and students. It is currently a private protected preview;
we may later offer free and paid subscriptions. We would use one organisation's
existing server-side API key, with application limits of 40 requests per day and
four per minute. We are not proposing full-text downloads, article redistribution,
AI reranking, multiple accounts or additional paid capacity.

Your pricing/data-reuse guidance describes commercial reuse of CC0 metadata, while
the linked service-terms PDF dated 2 October 2026 appears to apply broader access
and reproduction restrictions. Before any commercial use, please clarify in writing:

1. May a free-key multi-user subscription app query the API and display bibliographic
   metadata, publication-status warnings and provider-reported open-access links?
2. May users save that metadata and warning provenance in their private account,
   return to it on later visits, and export their selected bibliographic references
   in TXT, Word, PDF and RIS? We would not infer full-text entitlement or reuse rights.
3. Which service-terms provisions apply to those activities, how do they interact
   with CC0 metadata reuse, and are any attribution, retention, caching, redistribution
   or branding conditions required beyond the published guidance?
4. Please confirm the applicable free usage budget and operation costs for our
   existing organisation key, and whether usage can remain strictly free with no
   payment method, purchased credits or automatic paid overage.

A written response identifying the applicable current terms would help us keep the
commercial release gate closed until permission and zero-cost suitability are clear.

Thank you,
Andrew Lockhart
PhysioSidekick

Do not send this draft, register another key or follow up without the owner's
specific outreach instruction. A draft or metadata licence alone is not service
permission, full-text licensing or commercial launch approval.

## Provider audit update · 12 December 2026

This update supersedes older provider-demand assumptions for the new local source.
Neither provider is activated in the deployed app. These are arithmetic scenarios,
not measured hosted performance, guaranteed concurrency or a new allowance approval.

| Daily active users | OpenAlex calls per user if equally shared (40/day) | Crossref checks per user if equally shared (30/day) | Three OpenAlex pages + two uncached DOI checks per user: demand OA / CR |
| --- | --- | --- | --- |
| 5 | 8 | 6 | 15 / 10: within daily caps |
| 10 | 4 | 3 | 30 / 20: within daily caps |
| 20 | 2 | 1.5 | 60 / 40: both exceed caps |
| 50 | 0.8 | 0.6 | 150 / 100: both exceed caps |
| 100 | 0.4 | 0.3 | 300 / 200: both exceed caps |

Every page consumes one request even if duplicates reduce displayed results.
OpenAlex permits four starts/minute globally; Crossref spaces starts by 15 seconds.
There is no automatic queue or fairness allocation. A burst can be refused before
the daily budget is exhausted, and a few heavy users can consume it. Failed upstream
calls consume reservations too. Header-permitted process caches can reduce exact
lookup traffic, but cold isolates/restarts and absent cache directives mean cache
savings cannot be assumed. Ordinary Europe PMC/PubMed research and saved records
remain separate fallbacks. Keep both current caps unchanged. The current design is
a controlled pilot capacity, not evidence that either optional provider can support
100 active users reliably. No paid upgrade is recommended or purchased here.

The current [OpenAlex pricing](https://help.openalex.org/access/pricing/) reports
one free $1/day budget per app/person/organisation, reset at UTC midnight, with no
payment method required. Its [operation costs](https://help.openalex.org/access/example-costs/)
list keyword search at $1/1,000 requests and non-search filtered lists at $0.10/1,000.
Thus 40 keyword pages represent $0.04 of free daily usage; 40 exact filtered-list
calls represent $0.004. Our exact-ID implementation uses a filtered list, not the
free singleton endpoint. These are published usage equivalents, not charges incurred
or a guarantee about this account. No reranking, PDF download, prepaid credits,
extra accounts, key rotation for quota evasion or paid plan is used.

[OpenAlex authentication guidance](https://help.openalex.org/api/authentication/)
supports a server-side bearer header and one key for a multi-user app. Preserve the
existing approved key, no new registration or keyless workaround. Its data-reuse
pricing guidance explicitly permits commercial CC0 metadata reuse. However the
linked [2 October 2026 service terms](https://openalex.org/OpenAlex_termsofservice.pdf)
contain broader access/reproduction restrictions, without an explicit CC0 exception
in that PDF. Record this official-source tension for the existing commercial/provider
permission gate; do not infer legal clearance or contact the supplier here. CC0
metadata is not a licence to the linked full-text articles.

[Crossref's REST guidance](https://www.crossref.org/documentation/retrieve-metadata/rest-api)
permits metadata use for any purpose, with separate abstract copyright caveats.
The implementation excludes abstracts from bibliographic enrichment. Its
[access/best-practice guidance](https://www.crossref.org/documentation/retrieve-metadata/rest-api/access-and-authentication/)
recommends polite identification, caching, respecting rate/concurrency headers and
backoff. Published polite DOI capacity is higher than our cap; that does not authorise
raising it or establish service-level guarantees. Paid Metadata Plus is unnecessary
for the currently authorised pilot scope.

Crossref metadata and notices remain **visit-only**, up to 64 DOI results in the
browser; sign-out/account change/reload clears them. Earlier notices strengthen the
current visit's citations, rich/plain copying, TXT/Word/PDF and RIS Notes and are not
silently cleared by a later unknown result. The server's existing bounded process
cache honours provider cache directives and is not durable storage. A later visit
requires a deliberate repeat lookup to enrich a reference. Durable bibliographic or
notice snapshots would require an explicitly reviewed workspace/schema/retention
change and compatible rollback; none was made. Saved index retraction flags remain
in their existing record format. No background refresh or monitoring was added.

## Design assumptions and scenarios

Under £7.99/month, use charge counts, not impressions. Model paid users separately from free-tier users, trials and any other Workers on the Cloudflare account. To show that account sharing matters, the Worker figures include an illustrative 2,000 requests/day for other traffic, **not a measured baseline**. Replace that with real account telemetry before signing off.

- Ordinary day: 25% active × 1.5 sessions each × 35 gated Worker invocations/session. Busy day: 60% active × 2 sessions × 70 invocations/session. The normal protected route runs the Worker before gated assets, so repeated downloads count even though assets served without an invocation ordinarily do not. Doubling cold-load size or admitting as many similarly active Free users materially changes capacity.
- Busy session hypothesis: 180 D1 rows read and 40 rows written, including indexed write amplification and autosave/session/budget work. These are illustrative, not the numbers of queries or fiction recorded as measurements. Ordinary uncached Crossref checks/session: 0.35 attempted × 80% misses; OpenAlex calls/session: 0.25. Both services are currently off in the protected preview, so these are prospective. Invite burst: 35% of subscribers need one transactional email in a day, before unrelated traffic.
- GBP gross assumes all subscribers pay £7.99 monthly and successfully renew; payment fee sensitivity assumes standard UK cards plus pay-as-you-go Stripe Billing (1.5% + 20p Payments plus 0.7% Billing). Rounded indicative totals, not invoice quotations. No VAT, tax, failed payments, refunds, disputes, support time, FX, insurance, licensing or contractor costs included.

| Subscribers | Worker/day ordinary / busy | Busy D1 read / written | Crossref / OpenAlex misses or calls on ordinary day | Invite burst emails | Gross/month / indicative card + Billing fees |
|---:|---:|---:|---:|---:|---:|
| 25 | 2,329 / 4,100 | 5,400 / 1,200 | 3 / 3 | 9 | £199.75 / £9.39 |
| 100 | 3,313 / 10,400 | 21,600 / 4,800 | 11 / 10 | 35 | £799.00 / £37.58 |
| 250 | 5,282 / 23,000 | 54,000 / 12,000 | 27 / 24 | 88 | £1,997.50 / £93.95 |
| 500 | 8,563 / 44,000 | 108,000 / 24,000 | 53 / 47 | 175 | £3,995.00 / £187.89 |
| 1,000 | 15,125 / 86,000 | 216,000 / 48,000 | 105 / 94 | 350 | £7,990.00 / £375.78 |

Figures round counts up. Crossref cap remains 30/day with a 15-second gap; OpenAlex stays at 40/day and four per minute. Demand beyond caps is bounded, not paid traffic. Concurrency/time-window limits may hit before daily totals. A 1,000-user cold burst at 100 invocations per session instead of 70 creates about 122,000 Worker/day under the same assumptions. A six-figure funded D1 request budget does not prevent the 10 ms Worker CPU budget from being exceeded on one oversized asset transform, login or workspace save.

### What I would spend, and when
- **25–100:** spend £0 extra on plans if current readings stay comfortable. Batch invitations, do not schedule research alerts; collect latency, CPU tail, usage and support time with no patient data. Keep real billing off.
- **250:** budget attention before money. Several heavy DOI users can saturate the Crossref burst limit; email invite campaigns nearly consume a Free day. Pilot on production-like fictional data and count actual D1 indexed rows, not SQL statements. Gate at 70% account quota on repeated busy days, 8 ms p95 Worker CPU for the relevant gated actions, 80 transactional sends per day, or recurring cap/failure reports.
- **500:** keep provider limits and degrade gracefully; planned email batches must be spread without delaying security messages. Paid pricing is optional, not automatic: Cloudflare Workers Paid starts at $5/month. Resend Free has 100/day and 3,000/month; Pro starts at $20/month if post-launch reliability warrants it. Avoid paying for bulk research data when a click-through works.
- **1,000:** cold load and Free traffic can exhaust Workers; split asset paths only if authentication remains effective, and cap bad retries. A Paid model at these assumptions will often remain near the $5 base: 10M invocations and 30M CPU-ms included monthly, then $0.30 per million invocations and $0.02 per million CPU-ms. D1 included usage on Paid is 25B row reads, 50M row writes and 5 GB per month, then $0.001/million reads, $1/million writes and $0.75/GB-month. Put provider and infrastructure alerts in place before spending and set a break-even trigger based on actual receipts/support. Do not budget unquoted anatomy/vendor support or assume £7.99 yields these margins without retention data. At 1,000 fully paying monthly accounts for 12 months the model gives £95,880 gross; this could exceed the current [£90,000 rolling taxable-turnover VAT threshold](https://www.gov.uk/register-for-vat) if the supplies are taxable. Get accountancy advice on the treatment and total trading turnover before relying on net prices; this model does not deduct VAT.

Sources, checked 5 December 2026: [Workers limits and CPU](https://developers.cloudflare.com/workers/platform/limits/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [gated asset billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [D1 storage and row pricing](https://developers.cloudflare.com/d1/platform/pricing/), [Resend monthly and daily limits](https://resend.com/pricing), [Stripe UK Payments](https://stripe.com/gb/pricing), [Stripe Billing](https://stripe.com/gb/billing/pricing). Cloudflare/Resend examples are USD, not converted or quoted in GBP.

## Research access, collections, and student experience
- **Caching:** [Crossref recommends caching and respecting backoff](https://www.crossref.org/documentation/retrieve-metadata/rest-api/tips-for-using-the-crossref-rest-api). The current bounded isolate cache holds only sanitized exact DOI results for no more than 5 minutes and honors explicit private/no-store/no-cache and expiry. A bounded header spot check of the known DOI returned polite-single 10 per 1 second, concurrency 3, with no explicit cache control, ETag or Last-Modified in that response. Do not assume 304 support, hardcode shared long TTLs, or cache an unknown outcome as clearance. Measure repeated exact DOIs, cap-denials and cache hits first. If common across regions, consider a short shared cache for positive notices only, with expiry, timestamps, no per-user keys, no raw response, and test invalidation for reinstatements. D1 shared-cache writes add quota costs; Cloudflare Cache API is location-local. No caps or Crossref code changed in this pass.
- **DOAJ:** [The documented OpenURL DOI search](https://doaj.org/docs/openurl/) returned 302 to a known indexed PLOS article and 404 for a fictional missing DOI. Added it only when a paper has a DOI and no indexed full-text link. Sends no credentials, patient details or Sidekick account data; opens only on a deliberate click and tells the learner to check the DOI. It is a directory lookup, not proof of a match, access or lawful reuse. [DOAJ metadata terms](https://doaj.org/terms/) do not transfer rights to linked articles. No automatic API adapter, background query, integration contract or dump.
- **Collections:** Saved papers already have one named collection, optional notes, Unfiled view, search, and collection rename/filter. Overview now opens useful collections and recent papers directly. I would add a single Favourite toggle next if users want faster retrieval across collections; multi-level folders and many-to-many tags would add migration, sync and backup complexity without evidence. Saved research queries remain distinct from paper collections.
- **Dashboard:** Current-month CPD uses the local calendar, excludes future/prior entries, opens My CPD with that date range and supports an optional browser/account-scoped personal goal. This is not an HCPC target, clinical competence or CPD compliance. Latest revision and teaching records give returning students/clinicians a direct next action. No new persistence schema: only the personal goal lives in local browser settings and can be removed. Study/teaching links open existing records; they neither award credits nor create draft records.
- **Student review:** The existing units/check questions, revision sets and teaching workspace are distinct tools. Use a non-clinical fictional paper-reading walkthrough for first-run education, then let the learner create their own evidence-linked revision card and draft teaching outline. Do not force students into the FCP pathway. Measure completion and a second visit, not quiz scores as competence. Clinical or case-based content still requires exact-draft reviewer approval before promoting it. Existing reviewer/source mappings remain intact.
- **Anatomy:** the corrected BodyParts3D crosswalk remains a candidate, not evidence of completeness. Keep current model scope and accuracy caveats. Prioritise a side/head/attachments coverage review on one region before selecting another geometry source. Z-Anatomy still needs per-MSK-asset rights and accuracy checks, including separable attribution/share-alike obligations; no purchase, import or sign-off.
- **Stripe and account review:** prior exact sandbox checkout/webhook/cancel/refund/email evidence still stands. No replay. Keep live merchant and independent review gates separate. Verify real device keyboard/VoiceOver focus and mobile tap/zoom on the intended dashboard build; browser-emulated tests are not a physical-device pass. No GetFTR reply found in the scoped inbox search; existing monitoring active.

## Protected release cut
Use a narrow presentation-only overlay based on the exact verified 49165ebf Worker. Include only the new dashboard and click-to-lookup DOAJ link, retaining the incumbent authentication, routes, workspace schemas, exports and flag settings. Branch-only Crossref and library-sync pilots, previously unshipped app changes, billing and active DOI/OpenAlex behaviour are **not** part of this cut. Keep feature gates separate as planned in [the prior pilot note](DOI-STATUS-PREFERENCES-PILOT-2026-12-05.md). The [pinned manifest](../release/dashboard-review-2026-12-05/manifest.json) and `node scripts/prepare-protected-learning-dashboard.mjs <new-local-folder> --pinned` reproduce the exact offline review Worker without recompressing on Mac; use a full Git history. This keeps seven other protected research asset policies and all incumbent backend bytes unchanged. The three intended assets matched in the local Workerd signed-in check; anonymous asset/workspace requests were denied and legacy login, DOI protection and PDF/Word checks passed again against the exact fixture. Do not promote on the strength of these local results. Require protected fictional hosted verification (including Worker CPU and gate readback), then independently check staged bytes/settings and authorise deployment separately. Continue with the [authoritative launch gates](RESEARCH-PROVIDERS-AND-LAUNCH-GATES-2026-12-05.md).
