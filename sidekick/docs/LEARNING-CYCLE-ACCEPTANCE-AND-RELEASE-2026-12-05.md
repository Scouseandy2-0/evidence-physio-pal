# Learning cycle: protected review package and real-device acceptance

## Shipped vs candidate

- Hosted active remains the last independently verified protected release,
  Cloudflare `49165ebf-543b-4a10-be51-1a5bab44eb19`. No new route,
  change to any active version, billing or D1.
- [Review manifest](../release/learning-cycle-review-2026-12-05/manifest.json)
  layers **one signed-in browser policy** over the previous sealed dashboard
  candidate. Preserves the dashboard, DOAJ, prior reading and export workflow,
  and the exact prior backend, auth, route, assets and data policy. Adds
  browser bookmarks, revision return/suggestions and focus, and Android
  installation help. No new account sync in this release. Crossref, new DOI
  writes and institutional sync remain at their previously established
  activation states; this doesn't turn on any provider. `deploymentAllowed:false`.
- Independently prepared, opt-in **account preference pilot** on the branch:
  an additive `db/learning-preferences-pilot.sql` outside normal migrations,
  `LEARNING_PREFERENCE_SYNC=true` plus multi-account mode required.
  Never point a mixed branch build at the main preview. The package and the
  account sync pilot are different test targets.

## Verification completed locally

The sealed archive reconstructed byte-for-byte in pinned mode. The exact
candidate was loaded in Workerd at the protected runtime date, with
run-worker-first and fictional credentials/D1. All ten authenticated asset
hashes matched and all ten scripts were denied anonymously. Approved
legacy login, DOI-compatible workspace protection/editing, PDF and Word
passed; OpenAlex and billing stayed off, and outbound traffic was disabled.
That is an emulator rehearsal, not a hosted rollout or a device check.

The separate branch pilot passed actual rendered goal/bookmark controls
and conflict recovery with mocked fetch, and real API code on fresh SQLite
using the additive SQL, two isolated accounts, stale writes, oversized and
cross-origin requests, export and cascade. The full local suite, build and
package checks passed. No remote schema or user records were touched.

## Operating boundaries and read-only Mac package check

From the authorised checkout and project directory using installed Node 24,
without contacting Cloudflare:

```sh
cd sidekick
npm ci --no-audit --no-fund
node scripts/prepare-protected-learning-cycle.mjs "$(mktemp -d)/review" --pinned
```

Expected Worker SHA-256
`9f9364ff6e4b1e55e6d225bc0ab4a51eaf7c53b72c6e580700da3c0c12840ad7`.
Stop if different. Pinned decoding is independent of later branch source
edits. This command creates local files only. **No upload or deployment
command is authorised by this doc.** Next operator step requires an exact
disposable protected candidate with the same runtime settings, fake account
and fixture database. Verify asset hashes, gates, runtime/CPU, then remove
its public-facing test route; check the incumbent remains unchanged. The
existing signed-in preview is suitable for the older baseline device journey
but not evidence of new branch behaviour. Never activate live billing, or use
any real owner record/secret in the fixture.

## Mac Chrome or Safari (first pass, about 12 minutes)

1. In a private window on the designated **protected test copy**, open the
   app signed out. Confirm the app asks for a sign-in. Sign into the assigned
   disposable account normally. Record browser/version and approximate start
   time, not any account identifier or credentials. Check billing is disabled.
2. Use keyboard Tab, Enter and Escape from Overview into Learn. Open the free
   starter unit, reveal one explanation, check draft/review notice and return
   to the same opener. Bookmark it and verify it still appears after
   reloading on this browser. Find the learning check, answer and move on:
   focus should land on the explanation then the next question.
3. Use the pre-seeded two-card study set: one rated “another look” 26 h ago
   and one “recalled” 2 h ago. Open **My revision → Review 1 due**. Verify only
   the older card is offered. Reveal, rate recalled, wait for **Account
   saved**, reload and check that card is no longer due. Confirm a study
   session didn't add any CPD minutes. Open the latest session under FCP and
   verify pack bookmarks don't hide review status or unlock a Plus-only pack.
4. If this exact candidate hasn't yet had signed-in workflow acceptance, use
   a seeded legal citation or a known PMID, open original/full text, save,
   write a fictional abstract-basis appraisal and one linked CPD reflection,
   and export filtered PDF and Word. Check the target entry and citation in
   both and an out-of-range entry absent. Avoid filling provider quotas; no
   new DOI-only writes or checkout on this candidate.

## iPhone Safari and Home Screen (second pass, about 8 minutes)

5. Open the same protected test URL in **Safari**, use the same disposable
   account, confirm revision result and CPD entry are there. In this package
   unit/pack bookmarks and the personal CPD goal are browser-only, so they
   are **not** expected on another device.
6. On Learn turn on VoiceOver if it is safe to do so; swipe to the tabs,
   reveal the off-screen tabs with the labelled controls, open the quiz and
   check that answer feedback and the next question are read in order. Open
   and close a student unit, verify focus returns to its opener. Repeat one
   route at Largest reading size and rotate; no controls should be obscured.
7. In Safari open **Share → Add to Home Screen**, turn on **Open as Web App**
   if shown, tap **Add**, close Safari and open the new icon. Expect the
   correct name/icon and private gate; installed mode may require another
   sign-in. Confirm reload and app switching keep account data; while
   offline no private app data is promised. Log out in the installed app
   and verify the prior workspace is no longer accessible there. Report
   physical-device evidence separately from emulation.
8. Optionally repeat install, launch and sign-out on Android Chrome:
   **⋮ → Add to Home screen → Install** if offered; a shortcut can be
   available instead. Current HTTPS/manifest/scope/start URL/standalone
   and icon assets form a browser-installable base, without a store or
   fees. No service worker/offline cache or background push introduced.
   See [Apple Home Screen instructions](https://support.apple.com/en-gb/guide/iphone/iphea86e5236/ios)
   and [Chrome install criteria](https://web.dev/articles/install-criteria).
   System install promotion and standalone auth are still device checks.

## Separate sync pilot: two sessions on disposable D1 only

Apply only the additive SQL to a freshly isolated test copy and a populated
fictional copy; preserve the flags-off artefact and receipts. In one
disposable account A, set 60 minutes, bookmark a starter unit and FCP pack,
then reopen on a second device to verify account values. In a second
account B, confirm defaults and none of A's data. Back on A, use the same
base revision in two sessions: first clear a choice, then try to save the
stale second session. It should stop and require **Reload account choices**;
no automatic replay or silent browser fallback. After an ambiguous write
outage reload and verify before another edit. Browser-to-account copy
requires a click, never overwrites a non-zero account goal, and merges
eligible bookmark IDs only. Learning preferences export under
`preferences.learning` even if the flag is off; account deletion must remove
them by FK. Turn the flag off and back on in the fixture: workspace and
old browser choices remain, account choices return intact. Revision
ratings use existing conflict-protected workspace sync, not the new table.
Keep real data unchanged. The pilot remains off pending hosted security,
migration verification and actual device evidence.

## Prioritised review

- **Technical release gates:** signed-out access denied, approved login,
  exact hosted artifact and runtime CPU, real-device focus/navigation,
  PWA sign-out, and no lost or cross-account records. Scope retries to a
  genuine failure. Keep workbook/export fallbacks and verified rollback.
- **Human/commercial launch gates:** independent review for offered
  clinical learning and any marketed anatomy; approved scope, privacy,
  IP/insolvency and support/commercial readiness. Stripe sandbox results
  stand; live billing remains off. No TestFlight or app-store agreement
  required for the browser pilot.
- **Supplier gates only if relied on:** GetFTR reply and onboarding not
  assumed. OpenAlex remains at 40/day and 4/min; Crossref 30/day and at
  least 15 seconds between starts. No change to credentials or provider
  expectations.
- **Optional, not required for a non-anatomy private beta:** merged atlas,
  advanced recall models, notifications, offline records, native apps.
  Evidence of repeat use matters more than adding any of these.

## Content and product review by audience

| Audience | Strongest current path | Important gap before claiming depth |
| --- | --- | --- |
| Student | Five starter units, source reading, self-rated revision and bookmarks. | Introductory breadth only. Use guided exercises around what was read, design and uncertainty; don't score competence or imply anatomy completeness. |
| Newly qualified | Appraisal, follow-up and exports bridge reading to professional learning. | First-use path should make evidence basis, CPD and portfolio retrieval obvious. Test that users can complete a first fictional reflection unaided. |
| Experienced physio | Personal research library, filtered portfolio, editable teaching and repeat revision. | Show faster repeat use than document folders; test a second meaningful visit before adding tracking or new content features. |
| FCP and educator | Six source-linked draft packs with cases, agendas and primary references. | Independent approval, safety boundaries, current local applicability and visible review state before delivery. No inference that every FCP topic is covered. |

The inconsistent “V1 content floor” wording was removed from the pack
screen, Android installation is now discoverable alongside iPhone and
reading preferences, and return-to-learning work appears before building
new lists. Remaining observed design risk: too many sideways Learn tabs
on small screens, distinction between a supplied draft and a user's own
work, and possible session separation after install. Use the acceptance
tasks to observe those rather than assume a whole-device UX pass.
