# Source-delta inventory and paired owner inbox QA

## Source-delta inventory

From `sidekick/` use the exact two locally available Git commit IDs:

```sh
node scripts/review-preview-source-delta.mjs BASE_COMMIT CANDIDATE_COMMIT
node --test tests/review-preview-source-delta.test.js
```

The inventory groups changed paths by likely review scope and reports when an
asset change is paired with backend, schema, billing, recovery or release
tooling changes. A rename is reviewed according to both paths. Comments,
test files and CI paths are shown separately; unknown paths require broader
review. Use full commits (not working-tree edits or a moving branch name).
The command does not contact GitHub, inspect Cloudflare, print source file
contents or grant release approval. A single asset path still needs exact
package, dependency and target verification.

Five tests passed, including malformed status/path refusal and a rename
that cannot conceal a Worker change. The recorded development comparison
`8883e354dcff7f9535843d241f7e50902a35796e` to
`7dd7e7c0ac303a4bd25b9647ffc342f4857b4cdc` classified 31 changed records as
paired or broader review required, including Worker API and app assets.

## Paired owner inbox UI

With dependencies installed, run against a fresh development build:

```sh
npm run build
npm run build:preview
node scripts/check-paired-preview-inbox-ui.mjs
```

Three checks passed with the compiled Worker serving its actual app.js and
dependencies to a local DOM harness. The owner inbox kept the first 50
fictional cases visible when the actual Worker returned a simulated storage
error; retry recovered the final two without duplicates. Reviewing one case
changed exactly that row and confirmed no email was sent. The member UI
exposed no owner panel or case data. Neither workflow changed saved work.

This is paired local UI/API evidence, not a real browser/device test or
acceptance of the hosted Worker. Disposable SQLite, fictional credentials,
the preview's local asset binding, and a single simulated storage failure are
used; no provider calls, deployment changes or live-account access occur.
