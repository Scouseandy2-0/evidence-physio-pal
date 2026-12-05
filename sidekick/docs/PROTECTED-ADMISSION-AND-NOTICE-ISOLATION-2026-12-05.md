# Local release checks: preview admission and the cancellation notice fixture

1. **Packaged preview still requires both the outer gate and an invite.** The actual built Worker, in multi-account mode, redirects an anonymous visitor from the register page to the gate. Anonymous form and API registration both fail. Gate entry alone exposes the invite-only form, but a missing or unknown invite fails through both form and API, sets no account cookie, and leaves the local account, invite and session tables byte-for-byte equivalent in values. Nine assertions passed against the built Worker with fictional credentials and in-memory SQLite. This check runs as part of the existing packaged-preview check.
2. **The optional cancellation-notice schema cannot silently become a protected-preview migration.** Verified that the normal Wrangler config has no notice opt-in, remains on the ordinary migration directory with billing disabled, and neither pinned protected candidate nor compatible rollback contains notice bindings or schema references. The fixture-only SQL adds its own objects in a fictional SQLite database. Before and after applying it and queuing one fixture notice, the existing schema definitions and records, including saved workspace revision, account, entitlement, billing history and privacy request, remain unchanged. Two checks passed. No migration or rollback was executed against a hosted environment.

Reproduce from `sidekick/` using Node 24:

```bash
npm run build
npm run build:preview
node scripts/check-built-preview.mjs
node --test tests/notice-release-isolation.test.js
```

These are local safety regressions, not public registration approval, deployment, hosted billing configuration evidence, a backup of real records, or email delivery.
