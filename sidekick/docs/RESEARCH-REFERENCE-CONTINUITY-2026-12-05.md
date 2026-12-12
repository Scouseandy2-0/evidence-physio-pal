# Academic reference-format successor · 12 December 2026

The latest academic-formatting source is `eae3027`; the new export review separates
black academic reference lists from detailed verification reports, offers flagged
source exclusion, requires actual user-entered Leeds access dates (including bulk
entry), and retains essential retraction identification in references. APA uses a
centred bold heading, 0.5-inch hanging indent, double spacing and scoped safe year
letters. Leeds preserves its conventions and actual access date; Vancouver six-author
and AMA 11 remain distinct, with first-citation ordering controls and verified NLM
abbreviations only for four explicitly covered titles. Full unknown journal names
and incomplete metadata remain flagged; no invented abbreviations or access dates.

[Local evidence](../qa/evidence/academic-formatting-local-2026-12-12.json) records
979 passes, zero failures and two skips across 183 non-anatomy source files, 20 local
Chromium observations and actual Word OOXML/font and PDF/LibreOffice measurements
for all eight files. All 12 rendered pages were inspected. Unbroken DOI wrapping,
number alignment, black 12pt embedded Liberation Serif, italics, page margins,
paragraph spacing and ordinary whole-reference pagination pass. The oversized-first
reference stress case keeps heading and content together and continues without loss.
The original failed run is retained: old automatic-download/report-preamble tests
were updated to the explicit reviewed-export contract; filtering, numeric order,
CPD saves, isolation/no-write and return-focus checks remain. Old 64dd337 regression
history is not retrospectively changed.

Six **R3 opening passes** remain accepted in their exact historical scope.
Academic formatting acceptance remains open for the revised APA, Leeds Harvard,
Vancouver and AMA Word/PDF files. Compare each pair and its TXT; inspect italic
journal/volume text, hanging/numbered alignment, year letters, page breaks and the
long dummy DOI. Compare the separate style verification report; its warnings must
not appear as repeated guidance inside the academic list. The 12 records are
fictional; do not run DOI lookup. RIS can be imported into a disposable collection
with metadata lookup disabled, checked for 12 records and author/editor/retraction
notes, then that collection alone removed. Record the actual app versions and
specific filename/page issues. Ordinary editable Word text is supplied, not live
citation-manager fields. Full-assignment letters and in-text citations still need
matching; ambiguous/incomplete bylines remain unlettered and explicit.

The deployed preview, compatible floor, old premium/R2/R3, original career schema
and separately approved inactive candidate are retained. This is local academic
correction evidence only, with no clinical, authentication, schema, entitlement,
provider activation, cloud write or staging/promotion approval. The older provider/
career capable review retains its old UI and does not silently acquire these bytes
or an approval. Cloudflare retries remain stopped. Remote was independently read
at `32f6234`; later local commits need the guarded GitHub transfer using existing
Mac credentials, with no fresh login or deployment. No additional spend.

# Research and saved-reference continuity

Five development-branch improvements to the existing Research, Paper and
Saved Papers paths:

1. Official legacy PubMed links, Europe PMC MED article links, and an exact
   `MED:` label now resolve to the same PubMed ID in Research. Discovery
   filters do not hide the known paper; unrecognised links still stop.
2. Copied citations and RIS recover a missing year only from a valid indexed
   date. A year-only date is not turned into a specific day or month.
3. A paper already marked as retracted retains a warning when copied as a
   citation or downloaded in RIS. The literal title, DOI and end-of-citation
   source link are unchanged.
4. A saved paper keeps newer verified abstract text, date and rights if a
   stale response arrives. Retraction warnings are independent and sticky;
   current notes and collections are unaffected.
5. If a follow-up search page becomes empty as the index changes, loaded
   paper cards and count stay in place and Research explains that a new
   search is needed. An exact PMID never paginates. A genuine zero on the
   first page remains a successful empty search.

104 focused tests passed with fictional fixtures, including the existing
Research UI tested in a local DOM and a stale follow-up read through its
actual button. No real lookup, reference manager, deployment or hosted
acceptance was performed.

## Durable warning option · review proposal only · 12 December 2026

Current accepted behaviour retains newly seen index/Crossref warnings for the
current account visit and exports them when applicable; reload/sign-out clears
visit-only enrichment. No durable warning table or automatic saved-paper rewrite
has been implemented. The new capability candidate does not change that limit.

A proportionate proposal is an account-scoped, additive warning ledger for saved
DOI/PMID identifiers, separate from the saved paper's authored notes and citation
snapshot. Limit fields to account ID, validated canonical identifier, allowlisted
source/kind, validated notice DOI or original-index record link, observation time
and explicit review state. Do not retain search text, abstracts, full text, raw
provider payloads, clinical information, secrets or institutional credentials.
Record an indexed retraction flag even where no notice DOI is available, with its
actual provenance; do not invent a publisher notice. A user-approved “remember
publication warnings” behaviour should explain this new account storage first.

A later unknown response, reload, cache expiry or missing provider notice must not
silently erase an earlier warning. Preserve any reinstatement evidence alongside
the original notice and explain uncertainty. A stale check time is a reason to
review the publisher, not a reason to hide the warning. New observations come only
from existing user-triggered lookups within unchanged caps; no polling or new
monitoring. Do not treat this ledger as comprehensive publication surveillance.

Before implementation, review the exact additive schema, per-account validation,
bounded row/write limits, retention and unlink behaviour, export/import semantics,
foreign-key account deletion and record-conflict policy. Export the learner's
warning/provenance records with account data, and define removal when the associated
saved source is deleted. Avoid a global account-linked history or cross-account
notice exposure. The precise retention/deletion rules require privacy review and
owner approval; this proposal makes no legal-compliance claim.

A compatible flags-off rollback must preserve rows and continue exposing stored
warnings/read/export even when new ledger writes are disabled. Older code which
silently omits that ledger is insufficient as the final compatible reader. Rehearse
same-database upgrade/off/rollback and restore/import before any approved pilot.
Existing account records stay unchanged; the career schema approval does not cover
this proposal. Do not implement SQL, enable writes or modify privacy disclosures
until the schema/retention/isolation/rollback and feature-behaviour decision is
reviewed and separately authorised.

### Primary formatting and abbreviation sources checked

- APA: https://apastyle.apa.org/style-grammar-guidelines/references/basic-principles
- APA same-author/date: https://apastyle.apa.org/style-grammar-guidelines/references/examples/references-same-author-same-date
- Leeds journal article and article numbers/access dates: https://library.leeds.ac.uk/referencing-examples/9/leeds-harvard/11/journal-article
- Exact NLM catalogue entries: https://www.ncbi.nlm.nih.gov/nlmcatalog/0022623 ; https://www.ncbi.nlm.nih.gov/nlmcatalog/7908150 ; https://www.ncbi.nlm.nih.gov/nlmcatalog/0432520 ; https://www.ncbi.nlm.nih.gov/nlmcatalog/100968565 .

These are source checks, not independent human acceptance of every generated entry.
