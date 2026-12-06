# Mac · Save two inactive versions only

The approved scope is **Save only** on the existing `physiosidekick-preview`
Worker. The incumbent remains `49165ebf` at 100%. The authorised order
is the typed-data rollback floor, then the scoped non-anatomy candidate.
No Deploy, Route, Version URLs, bindings, Secrets, static-asset-folder
upload, settings change or D1 operation. Stop if the editor offers only
Deploy, if more than the existing main module would change, or if it
cannot save the whole file.

The Mac helper prepares and copies exact pinned bytes, and uses the
existing Wrangler session for read-only metadata. It does **not**
write to Cloudflare. Use your own logged-in Cloudflare dashboard.
At every stage use only the existing Worker editor and keep the Assets
binding and all previously deployed files as-is. Cloudflare documents
[version assets and settings](https://developers.cloudflare.com/workers/versions-and-deployments/) as part
of the version. A code-only inactive save retains the existing asset
setup by procedure; a settings comparison alone is not a fresh manifest
inventory.

1. Run `mac-inactive-preview-staging.mjs --copy-rollback PRIVATE_DIRECTORY`
   from the pinned checkout. It verifies the expected active and latest
   main version, prepares both modules, and puts only the verified
   rollback code on the clipboard. In the Cloudflare editor replace the
   current main module contents only. Click **Save**, **not Deploy**.
2. Reopen the newly saved inactive version from Cloudflare and copy its
   main module contents from the editor. Do not reuse the local clipboard
   as proof. Run `--verify-rollback-then-copy-candidate PRIVATE_DIRECTORY`.
   If the reopened bytes, latest saved ID, bindings or incumbent differ,
   this stops. A pass copies the candidate. Use the same code-only **Save**,
   again without Deploy.
3. Reopen the candidate from Cloudflare, copy its main module, and run
   `--verify-candidate PRIVATE_DIRECTORY`. This confirms both inactive
   IDs, exact bytes from the reopened editor, matching bindings/runtime,
   and no traffic move. It writes a redacted local receipt. Report only
   the two version IDs and whether dashboard route and asset settings
   stayed unchanged. Never paste main code or credentials into chat.

Do not retry a failed step by selecting Deploy or enabling preview URLs.
No promotion without the exact two verified IDs, preserved routes and
assets, candidate/rollback proof, and separate owner approval.
