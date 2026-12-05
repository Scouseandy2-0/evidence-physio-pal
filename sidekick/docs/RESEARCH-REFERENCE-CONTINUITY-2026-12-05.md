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
