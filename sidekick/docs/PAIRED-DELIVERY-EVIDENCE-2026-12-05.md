# Paired package delivery and scope evidence

These checks invoke the actual standard and private-preview development
builds offline. They use a fictional preview gate and a local static
binding, no account, provider connection, public request, or deployment.
They extend rather than replace the existing packaged JavaScript graph,
account workflow, and exact hosted release checks.

1. **Install and branding parity.** Verify the app shell references its
   manifest and icons, the manifest remains rooted to the expected future
   installation scope, and the three packaged PNGs declare the expected
   dimensions in their headers. The public favicon and touch-icon aliases
   must serve the identical bytes to their canonical assets.
2. **Packaged notice navigation.** Serve the actual support, privacy,
   storage, terms and cancellation pages through both Workers. Validate
   local links, document fragments, the footer access to support, and
   empty HEAD bodies with the same status, MIME and caching policy as GET.
   External support/help URLs and mail links are not contacted. This is
   navigation/asset evidence, not legal review or a guarantee of answers
   or mail delivery.
3. **Stylesheet dependency closure.** Resolve CSS imports and local
   font/image references with esbuild over served response bodies, and
   verify their bytes and MIME in both packages. Missing nested dependencies
   or disallowed external stylesheet loads fail rather than slipping
   through a check of the entry sheet alone. Inline data images remain
   separate; no browser rendering or full image decode is inferred.
4. **Reproducible named-asset scope.** The JSON receipt records the exact
   checked local paths, media types, lengths and SHA-256s in stable order.
   A comparison against a previous receipt requires both builds to agree
   now, the checked asset graph to stay the same, and exactly the listed
   expected paths to have changed. The inventory includes the checked
   documents/styles/install assets and app, sync, help and export modules;
   it is not a complete Worker or deployment identity hash and does not
   grant release approval.

After a coordinated build of both packages, from `sidekick/`:

```sh
npm run build
npm run build:preview
node scripts/check-paired-delivery-assets.mjs > /tmp/sidekick-delivery-before.json
# On a separate, locally rebuilt candidate for an explicitly reviewed narrow change:
node scripts/check-paired-delivery-assets.mjs --compare /tmp/sidekick-delivery-before.json --allow /sync.js
```

The current paired builds passed for 19 assets per package, six HTML
documents and the existing stylesheet. An earlier intentionally stale
package comparison stopped at `/app.js` byte drift. The five local
regressions also exercise an added nested CSS and font fixture, broken
notice links/headers, icon drift and an unrelated candidate path change:

```sh
node --test tests/paired-delivery-assets.test.js
```
