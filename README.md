# PhysioSidekick

Private educational prototype for UK MSK physiotherapists, first contact practitioners and physiotherapy students. Working name pending clearance.

## Repository layout

- **`sidekick/`** — the authoritative current application: static HTML/CSS/JavaScript served by a Cloudflare Worker, with account workspaces in D1.
- **Root-level `src/` and earlier Lovable/Supabase files** — the original prototype retained for history on `main`. They are **not** the current application and should not be deployed as PhysioSidekick.

## Branch and deployment

- Development branch: **`codex/physiosidekick-prototype`**.
- `main` is the old Lovable/Supabase prototype (commit `3986fb5`). Do not treat it as the current app.
- The current live preview is ChatGPT Sites **version 46**, built from source `2d027490761d4fc876e4d96db055bb2ede1bf4e9` on 29 November 2026. Later commits on the development branch are **not** deployed.
- Live paid billing is disabled. Do not enable live Stripe payments or invite paying customers.

## Run and verify locally

Use Node 24+ for the local SQLite preview.

```sh
cd sidekick
npm ci
npm test
npm run check
npm run build
npm run verify:deployment
npm run dev
```

The preview runs at `http://localhost:4173` with a fixed fictional account. It never uses production data. See [sidekick/README.md](sidekick/README.md) for architecture, evidence-integrity rules and limitations.

## Current status

As of 30 November 2026:

- 247 automated tests pass; syntax checks, production build and packaged-Worker checks pass.
- Automated accessibility checks found zero axe violations across the audited routes and viewports; Lighthouse accessibility scored 100 on the main routes. This is **not** a WCAG 2.2 AA certification or a physical-device/screen-reader sign-off.
- Research lookup, exact PMID/DOI handling, saving, library persistence and paper detail were exercised against live Europe PMC/PubMed responses.
- Remaining gates include physical iPhone/Safari/VoiceOver testing, independent clinical and content review, licensed comprehensive anatomy, Stripe sandbox verification, supplier/privacy evidence, an independent Cloudflare deployment decision and explicit owner release approval.

## Authoritative documents

- [V1 scope and acceptance checklist](sidekick/V1-COMPLETION.md)
- [Current developer status](sidekick/docs/COMPLETION-STATUS.md)
- [Testing log](sidekick/TESTING.md)
- [Practical work order](sidekick/TODO.md)
- [Governance and data protection pack](sidekick/docs/GOVERNANCE-PACK.md)
- [Privacy operations](sidekick/docs/PRIVACY-OPERATIONS.md)
- [Business and privacy decisions](sidekick/docs/BUSINESS-AND-PRIVACY.md)

## Boundaries

This is educational software, not patient-specific advice, accredited training or a clinical competency assessment. Do not enter identifiable patient information. Do not invent clinical evidence, review status, compliance certification or deployment success. No commercial launch before May 2027 at the earliest.
