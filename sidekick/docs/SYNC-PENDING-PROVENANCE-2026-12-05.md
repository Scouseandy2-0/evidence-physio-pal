# Across-device pending saves and recovery provenance

Development-only and tested with fictional data; no account, provider or
hosted app was changed.

1. **Keep the source revision of pending edits.** A reloaded conflict now keeps
   the revision the device actually edited against. Editing that copy and
   reopening the tab cannot silently mark it as based on a newer account copy.
   A save acknowledgment advances the base only to that exact committed
   write; another device's newer version still blocks stale saves. Explicit
   “Combine both versions” may rebase only after it validates and builds the
   merged copy. Older cache envelopes keep the same stored field names.
2. **Keep malformed device snapshots recoverable.** A present but malformed
   cached snapshot such as `false`, `0` or an empty string is not an empty
   queue. Affected workspaces show the verified account copy, pause editing,
   and offer the original cache text for recovery. It is not an import-ready
   backup and never goes to account storage automatically. A valid explicit
   recovery or account-copy choice still ends the pause.

The new tests use the real sync controller and local SQLite workspace API.
They reproduce the conflicting edit/reload sequence and show that both
versions remain available until explicit merge. Another fixture exercises an
edit queued during a successful save while the second device writes a newer
revision. Malformed caches remain recoverable across reloads without a write, and a corrected import also keeps earlier valid pending edits.

```sh
node --test tests/sync-pending-provenance.test.js tests/account.test.js tests/lifecycle-saves.test.js tests/trial.test.js
```

55 targeted local checks passed. Real network/account or browser device
acceptance is separate.
