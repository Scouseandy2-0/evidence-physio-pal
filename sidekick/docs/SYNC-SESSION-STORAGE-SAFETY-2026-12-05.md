# Account-transition and recovery-storage safeguards

Development changes and fictional local testing only. No authentication,
Cloudflare deployment, real workspace, account or device settings changed.

1. **Hide previous-account workspace and pending exports after a confirmed
   switch.** A refresh, initialization, or combination read that identifies
   a different account detaches the previous account's displayed data,
   pending-export state and status before the new view is used. A cache
   already written stays under the old account key. Pending data held only
   in RAM is parked privately in the open tab and is accessible to the sync
   controller only after a new server read confirms its exact account. When
   a held copy and a later browser cache differ, neither auto-uploads, and
   both are retained for recovery review. A copy that could not be written
   to browser storage cannot survive closing or reloading that tab merely
   because it was parked. This is not a session-wide logout or cache redesign.
2. **Do not mistake unreadable storage for an empty recovery cache.** A
   storage read exception leaves the verified account visible but pauses
   edits, imports, replacement and queued writes. A retry first checks the
   cache again; the original recovery copy is not overwritten. A temporary
   workspace-cache write warning clears after a verified successful write.
   That does not clear a separate legacy-marker or local-cleanup failure.

Five focused checks fail on the previous implementation and pass with these
guards. The fixtures use the real sync controller and local workspace API,
not active devices. Sixty targeted checks passed:

```sh
node --test tests/sync-session-storage-safety.test.js tests/sync-pending-provenance.test.js tests/account.test.js tests/lifecycle-saves.test.js tests/trial.test.js
```
