# Protected preview: selected usability release

## Deployment result, 5 December 2026 UTC

Cloudflare confirmed saved version **d8865c6d**, source SHA-256
`e5a9ac61fb32a0a76a0e79b90e4e3c93d6c6ee1bc8963dd9b400c111b153dfbe`.
Exact saved editor bytes were read back before promotion. The dashboard then
showed **100% Ready** on the existing protected preview. The incumbent
**2d89e1de** remains available as the same-owner, same-recovery-sender
rollback point. No migrations, account or workspace edits, secret changes,
billing changes or public exposure changes were performed.

Hosted unauthenticated smoke passed **19 standard checks and five targeted
checks**. Owner setup kept its protected return path, the three changed assets
remained gated, and unauthenticated billing was denied. The successful,
signed-in delivery of the three patched asset bodies was checked with fictional
workerd/D1 locally, not from a real owner's hosted session. **iPhone Safari device check passed (owner-confirmed, 5 December 2026):** CPD enlargement/zoom and landscape worked on the protected preview. **iPhone VoiceOver (owner-reported, 5 December 2026):** the workflow works but feels clunky. Record this as a functional device pass with a usability follow-up, not a clean accessibility sign-off. The report does not isolate the rough interaction or separately establish the precise filter announcement and dialog return-focus behavior. Keep that as the scope of any focused follow-up; no need to repeat the full device or export suites. No need to rerun basic export, Zotero, billing or recovery
checks merely to reconfirm.

Work's implementation is c98606c (evidence at 06c3fe5). This separately
selects only the three changed presentation assets. It does not run the
default mixed-source auth promotion, any migration, settings update, secret
change or record write.

Deployment precondition: protected Worker physiosidekick-preview, exactly
one active version at 100% (expected incumbent 2d89e1de), incumbent editor
bytes SHA-256 d570cb0bf1c05e7dbbc2a751f82b54731c48f2f60135c26b24b780a96921bd8c.
Stop on drift or a concurrent deployment. Rollback is the same exact
owner-compatible incumbent, not an older password-only package.

Build: `node scripts/build-usability-overlay.mjs`. It verifies the exact
incumbent bundle and appends the inert static response change in
`release/usability/worker-appendix.txt`. Preserve the original static asset
binding. The old handler answers first; only successful, private, correctly
typed GETs for app.js, styles.css and portfolio-exports.js at the existing
origin are eligible. Expected source anchors must match before a change is
applied. The PDF dependency prefix is streamed unchanged. Responses for
other paths and unsuccessful/private gate responses are untouched.

Local verification: `node scripts/check-usability-overlay.mjs` passed 28
checks, including anonymous refusal and authenticated fictional workerd/D1
asset delivery, owner setup, unchanged workspace, streamed PDF patch with
different chunk sizes, original response headers and unknown-source
fallback. No hosted device/VoiceOver or Free-plan CPU claim follows from
these checks. After publishing, verify the deployment version, protected
entry, owner setup route and closed billing without live account writes.
