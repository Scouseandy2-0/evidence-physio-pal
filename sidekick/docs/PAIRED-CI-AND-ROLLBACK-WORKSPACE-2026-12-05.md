# Paired CI and saved-work rollback gate

The development branch now has two separate local checks in
`.github/workflows/sidekick-paired-release-gates.yml`. Relevant source, schema,
release-fixture and workflow changes trigger both jobs. Checkout uses
read-only repository access without persisting credentials. Neither job
reads a production secret, opens an account or has a release step.

- **Paired preview job:** builds the standard and preview packages with the
  pinned dependencies, then exercises the compiled preview Worker and the
  assets it actually serves. The existing seven tests check fictional
  gate/account boundaries, stable 52-record inbox paging, saved search,
  backup parsing and off-by-default billing/registration/recovery.
- **Workspace rollback job:** reconstructs the exact pinned historical
  Workers `e8645bc5` and `8ea98d07`. On a single disposable SQLite database,
  five checks pass: two fictional identities and workspaces survive the
  explicitly selected additive schema; the owner saves on the newer Worker;
  the compatible rollback sees that note and linked CPD without a new sign-in;
  a stale revision is refused; and the owner can save on the rollback and see
  that revision on returning to the newer Worker. Member data and both
  accounts remain unchanged. A guard denies provider fetches. No dependency
  install is needed for this job.

To reproduce from `sidekick/` with Node 24:

```sh
npm ci --ignore-scripts
npm run build
npm run build:preview
node scripts/check-paired-preview-workflows.mjs
node scripts/check-protected-rollback-workspace.mjs
```

Rollback here means changing which verified Worker handles requests while
keeping the schema; **do not apply a down migration**. This is not a hosted
rollback, a D1/provider durability test, approval to deploy a different
candidate, or passkey-only rollback acceptance. GitHub job results should be
reported separately from the local run.
