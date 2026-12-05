# Ten further improvements and the protected app release

No credentials, real records, anatomy, public registration, live billing or
customer messaging were changed by the development work. All 577 local tests,
both builds, the ordinary package checks, and 28 checks of the exact
asset-only candidate passed with fictional data.

| # | Improvement | Scope |
|---|---|---|
| 1 | Workspace search can broaden to all record types or clear, and announces a brief result count. | App asset candidate |
| 2 | CPD has direct keyboard-friendly jumps between filters and selected reflections. | App asset candidate |
| 3 | Problem reports can omit recent navigation and clear the local draft. | App asset candidate |
| 4 | Owner privacy API pages open requests deterministically beyond 50 and reports a consistent total. | Development only; UI paging integration and a separately accepted backend release are still needed |
| 5 | Known learning-catalogue outages produce fixed, privacy-safe signals, excluding arbitrary paths and user content. | Development only; backend |
| 6 | Fictional cancellation-delivery ledger keeps one attempt through a restart and records uncertainty without resending. | Local QA only |
| 7 | Redacted operator drill distinguishes provider acceptance from inbox receipt and holds the live release off. | Local QA only |
| 8 | Package verification checks 33 JS/CSS/HTML assets in each build for parity, MIME and caching. | Build gate |
| 9 | Package verification exercises six limiter/database failure and recovery checks. | Build gate |
| 10 | Repeatable app.js-only candidate preparation verifies the incumbent, source bytes, anchored changes and package size. | Release tooling |

## Protected app release: deployed

On 5 December 2026 Cloudflare served the app.js-only release as **e8645bc5**
at **100%**. Before saving, the installed version matched the expected
incumbent source checksum. The candidate was saved as Ready without moving
traffic, the saved source was read back and matched the local fingerprint
exactly, and the original version was confirmed at 100% before promotion.
Only e8645bc5 was promoted. The prior `8ea98d07` remains the compatible
rollback target for this release. Both billing flags were false, account
mode remained multi, DB and limiter bindings matched, version preview URLs
were off, and no cron triggers were configured.

All 19 standard and four targeted signed-out hosted checks passed. The four
covered redirect and preserved return path for owner setup, protected CSS
and portfolio assets, and unauthenticated Checkout denial. Signed-in assets,
the fictional workspace, and owner setup were tested only in local workerd
with fictional accounts. No real-account login, signed-in hosted acceptance
or physical device checks are claimed.

### Scope and reproduction

The supported asset-only lane starts from verified version `8ea98d07` and
its exact installed Worker fingerprint. Only the new `/app.js` content is
added to the existing pinned response transformer. This includes earlier
saved-library filters/export matching and branded report/privacy links.
Earlier CSS, PDF export, owner sign-in, passkey and recovery patches remain.
The package is not a full engineering source promotion. In particular,
backup parser and new backend changes do not belong to this app.js-only
release. Neither billing nor the cancellation email harness is being deployed.

Candidate SHA-256: `566be21b76dd006fee7822077ddebb91362cb07509db2c2c5ff92cb1a9c49a64`.
Incumbent and rollback target for this candidate: `8ea98d07`, SHA-256
`877c8c05f3d1ff44b0d47d4ca8085a49365b04c6897074b2b80532b7335587b0`.
The committed gzip/base64 additions contain only the reproducible app.js
delta. They do not contain records or access credentials.

Run from `sidekick/` with the historic source commit available and the
locked app and passkey-runtime dependencies installed:

```sh
node scripts/prepare-protected-appjs-release.mjs
node scripts/check-usability-overlay.mjs --appjs-candidate
```

These commands reproduce and verify the candidate locally. There is no
automatic deployment, database migration or production promotion in this
command.
