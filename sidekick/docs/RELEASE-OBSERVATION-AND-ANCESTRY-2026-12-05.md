# Protected release evidence: scope, timing, bytes and ancestry

These checks are local. They do not contact or update Cloudflare, verify a
real provider observation, change release permissions, or exercise sign-in.

1. The existing manual record checker accepts only its named fields and
   exact value types. It rejects extra policy fields as well as extra
   observation fields. A reference includes `version` and `sourceSha256`.
   A pinned historical manifest reference may also have `appendixSha256`.
   Do not attach raw provider responses or private settings to reports.
2. `observedAt` must be a real UTC ISO date/time ending in `Z`, with no
   fractional part or three millisecond digits, and no more than five
   minutes old. After promotion, the active and saved observations must use
   the same version ID, not just different IDs with a matching
   historical prefix. Prefer exact full IDs for real dashboard observations.
   The checker still cannot independently prove a manual timestamp,
   version-prefix uniqueness, or what was observed.
3. `--prepare` only reserves a fresh local folder. It reads both written
   files back and verifies their lengths and SHA-256s against the pinned
   release pair before writing `receipt.json`. The receipt records each
   verified filename, version, length and digest. Missing receipt means the
   preparation did not finish. A failed run can leave incomplete local
   files; do not reuse them or infer successful staging. An existing folder
   is never silently overwritten.
4. `review-preview-source-delta.mjs <base-sha> <next-sha>` still inventories
   paths, without treating them as package evidence. It also reports
   forward ancestry, reverse ancestry, divergence/unrelated history, or
   uncertainty in a shallow checkout. A path-only comparison can still be
   useful even if it is not a verified forward change. Ancestry is not
   artifact, release, or deployment approval.

The normal source-promotion gate remains closed. Historical rehearsal still
verifies the same pinned pair. No release receipt can replace the independent
hosted readback, compatibility or manual confirmation steps.

## Verification

```sh
node --test tests/release-observation-provenance.test.js tests/protected-preview-release.test.js tests/review-preview-source-delta.test.js
node scripts/protected-preview-release.mjs --rehearse
```

28 tests passed, seven new. Proof covered real local Git branches, manual
receipt rejections, exact file readback, refusal to overwrite the output
folder, and no complete receipt when simulated readback differs.
