# Protected CPD search and exports release (5 December 2026)

Cloudflare confirms `c70efc94` Ready at 100% on `physiosidekick-preview`. Prior `e7de026e` remained Ready and is the compatible code rollback. No database rollback is part of this release.

- Source and checksums: [paired manifest](../release/cpd-pair-2026-12-05/manifest.json) at `5d14a45db2227db98a6fadad021ec729adce1148`.
- Before promotion, both downloads from the signed-in protected app matched the pinned incumbent byte digests. The live incumbent source and the candidate saved as an inactive version were independently copied from the editor and matched their pinned Worker digests.
- After promotion, the signed-out hosted GET check passed 23/23. Direct anonymous GETs to both CPD file URLs also remained gated. The signed-in after-deployment byte check must be recorded separately once both fresh downloads are available; local tests are not hosted signed-in evidence.
- Only the CPD search/filter and export assets were targeted. No settings, secrets, bindings, database migrations, clinical content, anatomy, public access or billing were changed.
