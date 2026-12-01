# Dependency advisory review — 30 November 2026

Scope: `sidekick/package-lock.json` at commit `872ca41`, checked with `npm audit` and `npm outdated`. No dependency was upgraded or removed in this pass.

## Runtime dependencies

`npm audit --omit=dev` reports **0 vulnerabilities**. The Worker does not install npm packages at runtime; browser and Worker code is bundled by `scripts/build.mjs`.

## Development-only advisory

`npm audit` reports **4 moderate** findings:

- `esbuild <=0.24.2` — GHSA-67mh-4wv8-2f99: the esbuild development server can allow a website to send requests to it and read responses.
- Path: `drizzle-kit@0.31.11` → `@esbuild-kit/esm-loader` → `@esbuild-kit/core-utils` → old nested `esbuild`.
- This is build/schema-generation tooling, not the shipped Worker bundle. The project does not expose an esbuild dev server. The advisory therefore has no demonstrated production path here.

`npm audit fix --force` proposes `drizzle-kit@0.18.1`, a breaking downgrade from the current `0.31.11`; it was **not** applied. `drizzle-kit@0.31.11` is the latest release and still declares the affected loader dependency. Monitor upstream and re-check when the loader is updated. Do not run untrusted sites while a local esbuild-based dev server is active.

## Optional updates not applied

- `docx` 9.16.1 → 9.16.2 (patch).
- `three` 0.186.0 → 0.187.0 (minor).

Both would require a full test/build/export regression pass. They are not security findings and were left unchanged to keep this audit scoped.

## Boundaries

This is a package-manager advisory review, not a software-composition analysis of the worker runtime, a penetration test or a guarantee that no vulnerability exists. Re-run `npm audit --omit=dev` and `npm audit` after dependency or build changes.

## Update — 1 December 2026

A scoped npm override now forces the legacy `@esbuild-kit/core-utils` loader used by `drizzle-kit` to resolve `esbuild` 0.25.12 instead of its pinned 0.18.20. `npm audit` and `npm audit --omit=dev` both report **0 vulnerabilities**. `npx drizzle-kit check` passes and `npx drizzle-kit generate` reports “No schema changes, nothing to migrate”, so migration generation still works under the override.

This is a local tooling override, not an upstream `drizzle-kit` fix. Re-check it whenever `drizzle-kit` or the loader changes. It removes the known advisory path but is not a guarantee that no vulnerability exists; the full suite, builds and packaged-worker checks are still required after dependency changes.
