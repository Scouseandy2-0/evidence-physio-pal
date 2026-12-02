# D1 backup and restore verification — 1 December 2026

Scope: the dedicated preview database `physiosidekick-preview-db` (`c8e0f027-6af8-420a-891d-5a6bd80b1fbd`) only. No Sites, Project Sherlock or legacy database was read, exported or restored. The exports contain fictional preview data and are kept outside the repository in the approved temporary workspace.

## Exports

| Point | File | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| Before `0003_accounts.sql` | `physiosidekick-preview-db-20261201-205716.sql` | 2,341 | `372db96cc71623ced660218043e084b40220c4cae3ffd4c2e0abf225700e71fd` |
| After accounts and hosted checks | `physiosidekick-preview-db-20261201-211010-post-accounts.sql` | 5,498 | `dac7383a5897ac80b7a2e03e8444e2db13c8f151ae1e16dbf7e53eb2264da8c5` |

The pre-migration export was taken before applying `drizzle/0003_accounts.sql`. The post-account export was taken after the hosted account checks, invite anonymisation and session cleanup.

## Restore check

Both files were restored into separate in-memory SQLite databases with Node 22.23.5 `node:sqlite`. The reusable verifier is:

```sh
npm run verify:backup -- --file <export.sql> \
  --expect-owner preview-owner --expect-revision 8
```

For the post-account export, the verification also required the three account tables, migration `0003_accounts.sql`, one account row and zero live sessions:

```sh
npm run verify:backup -- --file <post-accounts.sql> \
  --expect-table accounts --expect-table account_sessions --expect-table account_invites \
  --expect-migration 0003_accounts.sql \
  --expect-owner preview-owner --expect-revision 8 \
  --expect-row-count accounts=1 --expect-row-count account_sessions=0
```

## Results

- Both exports restored without SQL errors.
- Pre-migration tables: `billing_events`, `d1_migrations`, `memberships`, `privacy_requests`, `workspaces`; no account tables.
- Post-account tables: the same five plus `accounts`, `account_sessions` and `account_invites`.
- Pre-migration migrations: 3. Post-account migrations: 4, including `0003_accounts.sql`.
- `workspaces`: one row in both exports, owner `preview-owner`, revision `8`.
- The workspace `data` SHA-256 is identical before and after the migration: `4a6b9c287de88f5ada145c90a98b1775fea711cfb0b68994388186cb22127dba`. The migration did not rewrite the existing owner workspace.
- Post-account account row: `preview-owner`, role `owner`, 100,000 PBKDF2 iterations, 43-character base64url hash, not disabled. No hash, salt, email or workspace content is reproduced here.
- Post-account `account_sessions`: 0. `account_invites`: 5 anonymised test rows with no email or used-by value.
- `billing_events`, `memberships` and `privacy_requests`: 0 rows in both exports.

## Limits

- This verifies that the SQL exports are readable and internally consistent when restored into SQLite. It is not a Cloudflare Time Travel restore, a restore into a separate live D1 database, or proof that provider backups are retained or deletable.
- The verifier prints counts, hashes and an optional owner-match flag; it does not print workspace contents, emails, password hashes or invite codes. Do not paste real exports or query output into chats, issues or public documentation.
- Keep exports private, access-controlled and deleted when no longer needed. Do not commit them. A backup is not a source-control backup and does not replace the repository or the provider's own recovery controls.
- Re-run this check after any schema migration and before relying on a restore. A successful restore does not prove application-level behaviour; the full test suite and hosted checks remain separate.

## Cloudflare Time Travel metadata — 2 December 2026

Read-only provider checks were run against the dedicated preview database only:

- `wrangler d1 info physiosidekick-preview-db` reports database ID `c8e0f027-6af8-420a-891d-5a6bd80b1fbd`, created `2026-11-30T16:48:01.373Z`, 8 tables, region `WEUR`, jurisdiction `null`, size 119 kB and read replication disabled.
- `wrangler d1 time-travel info physiosidekick-preview-db` returned a current restore bookmark.
- `wrangler d1 time-travel info physiosidekick-preview-db --timestamp 2026-12-01T20:50:00Z` returned a bookmark for a point before the accounts migration was applied. The migration timestamp was `2026-12-01 20:57:24` in the post-account export.

The bookmark values are restore credentials and are retained only in the private temporary operations file, not in this repository. This confirms that Cloudflare exposes current and pre-migration point-in-time bookmarks for the preview database. It does **not** prove a restore, a fork/copy into a separate database, retention duration, or application-level correctness after restore. A controlled restore drill must use a separate reviewed target or a documented maintenance window, never an in-place restore over the live preview without explicit approval.

Do not run `wrangler d1 time-travel restore` against `physiosidekick-preview-db` merely to test it. A restore can replace current data and is not reversible by re-running the command without another verified bookmark.
