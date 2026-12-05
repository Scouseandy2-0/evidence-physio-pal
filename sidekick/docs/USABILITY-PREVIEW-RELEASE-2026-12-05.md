# Protected preview: selected usability release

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
