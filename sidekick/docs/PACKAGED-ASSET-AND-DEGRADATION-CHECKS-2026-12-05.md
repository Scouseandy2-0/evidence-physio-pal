# Packaged app-shell and recovery checks

Two offline release checks run from the existing packaged-preview check. They
use the development package, not the separately pinned live preview overlay.
Both run on the owner's local pre-deploy path and do not use real credentials.

1. **Module graph and asset response parity.** Parse the actual HTML entry
   points and use esbuild's browser module resolver to read the module graph
   from both Worker responses, including the literal lazy PDF/Word export
   import. Compare both sets and SHA-256 hashes. Require the expected asset
   MIME, no-store caching, cookie variance, MIME sniffing protection and
   zero bodies from representative HEAD requests. An asset build that trails
   a changed source file is caught even if each package compiles alone. The
   preview uses a simulated file binding; no Cloudflare asset upload occurs.
   The paid interactive anatomy viewer remains a separate lazy dependency
   and was intentionally not fetched or changed.
2. **Controlled dependency outage and recovery.** Exercise the actual packaged
   multi-account preview with its gate limiter missing and then throwing.
   It remains closed with Retry-After, emits only a fixed category/status
   and permits ordinary sign-in when the limiter is restored. Verification
   also checks that with an unavailable account database, the account login
   page and registration API return safe errors without account cookies; the
   outer gate does not substitute for individual workspace sign-in. No real
   account, database writes or simulated alert delivery.

From `sidekick/` with Node 24 after installing pinned dependencies:

```sh
npm run build
npm run build:preview
node scripts/check-built-preview.mjs
```

The checks are verified locally; this is not browser/device acceptance, a
hosted outage drill or proof that a deployment succeeded.
