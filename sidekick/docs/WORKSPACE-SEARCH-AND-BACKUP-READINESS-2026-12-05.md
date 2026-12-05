# Workspace search and backup readiness

Five development-branch improvements, verified with fictional records only:

1. Workspace Search finds saved papers by individual author names, publication year or indexed date, and indexed publication type. Words can span titles and these fields; exact PMID/DOI behaviour is unchanged.
2. A CPD reflection can be found by its saved follow-up date, as well as by the original activity date. This does not create a reminder or change due dates.
3. A teaching session can be found by an attached source title even if the citation snapshot omits that title and the paper is not separately saved.
4. An empty JSON object or an older envelope with no record sections cannot be mistaken for a workspace. Genuine empty backups, including legacy backups with present empty sections, still restore.
5. An explicit false or zero cannot silently become an absent paper full-text link during restore. A genuinely absent link and the older blank-string representation remain supported.

The new regression fixture uses the normal export and import functions before searching. It does not change backup version, record storage, provider data or hosted configuration.
