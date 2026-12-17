# PhysioSidekick public source snapshot

This branch publishes application source only. It is not the reviewed release artifact, deployment instructions, a preview, or a release approval. Purchases and public trials are hard-disabled in the exported source. Live merchant pins, project binding and branch workflows are not included; private release history, evidence and current draft educational content were not imported.

For a local, unbound review, use the locked Node dependencies, run `node scripts/build-pdf-security-renderer.mjs` in this directory to regenerate the vendor bundle, then run `node scripts/build.mjs --billing-off-review`. Do not deploy this snapshot. No new anatomy assets are included.
