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

