# Career pathways · local first slice

Student, Professional and Advanced are optional account-scoped browser
preferences. General Overview remains available when skipped/cleared, unknown,
guest or signed out. Choice never modifies account roles, subscriptions,
workspace records, APIs, schemas or quotas. Storage denial retains a choice
for the visit with an explicit message; sign-out clears transient choices.

Selected priorities lead Overview. The existing general workspace is available
under “More from your shared workspace”; global navigation remains unchanged.
Student starts with accessible starter units or an actual latest revision set;
Professional prioritises due CPD then a reflection; Advanced resumes teaching
or uses the shared guarded creation action. Search shortcuts preserve original
filters. Existing draft protection and entitlement guards handle record actions.
No fictional last-unit state, anatomy promise or automatic provider lookup.

## Evidence

- Full changed-tree suite: **899 tests passed, 0 failed**, Node 24.22.3.
- After collapsing secondary general content, affected career/learning DOM
  tests and the Chromium walkthrough were rerun (see saved receipt).
- Actual headless Chromium at 390 px and 1440 px, 200% text, keyboard modal
  traversal/return focus; empty/populated views, skip/change/clear/unknown,
  account detach/reconnect, signed-out neutral state, denied storage, original
  search filters and existing teaching/reflection actions passed.
- Synthetic API responses with revision checks; all external requests blocked.
  No provider requests observed, no page errors. These are browser UI results,
  not actual D1/cloud authentication or native Safari/iPhone/VoiceOver acceptance.
- Full app and preview builds passed. Sealed release pins unchanged; this feature
  build is not approved for staging or release.

## Failures and corrections during verification

The system Chromium launcher pointed to an absent executable; a scratch-only
pinned Chromium package was used, with normal origin security retained.
Initial browser fixture reseeding used fragment navigation without reloading
app state; the harness now forces a new document between fixtures. Its URL
assertions were adjusted to include that fixture query. Account refresh
correctly detached a changed identity; the test now verifies neutral state and
explicit reconnect instead of expecting automatic adoption. These were harness
limitations, not evidence of application or hosted repairs. Earlier passing
stages were retained; final successful run covers the complete walkthrough.

Reproduce with scratch Playwright Core 1.58.2 and @sparticuz/chromium 143.0.4:

```sh
SIDEKICK_PLAYWRIGHT=/absolute/qa-tools/node_modules/playwright-core \
SIDEKICK_CHROMIUM_PROVIDER=/absolute/qa-tools/node_modules/@sparticuz/chromium \
node scripts/check-career-pathways-browser.mjs /absolute/private-results
```

The script binds loopback only. API behaviour is synthetic and explicitly
labelled. Screenshots are for local visual review; the committed receipt keeps
checks, browser version and scope. No new npm dependency or CI job in the app.
