# Workspace lookup for portable references

- A precise DOI search still finds saved appraisals, their explicitly linked CPD
  reflections, teaching sources, and revision cards when the separate Library
  paper is no longer saved. The fallback reads only the terminal official DOI
  resolver link from an attached citation snapshot and requires a valid
  referenced PMID. A current valid DOI from the saved record takes precedence.
  An unrelated DOI in notes, learning text or the middle of a citation is not
  taken as a reference identity.
- Workspace search recognises the canonical Europe PMC `/article/MED/<PMID>`
  and legacy NCBI `/pubmed/<PMID>` URLs as exact PubMed IDs. It still supports
  existing DOI/PubMed forms and ordinary numeric keyword searches. Non-MED
  Europe PMC paths, lookalike hosts, embedded credentials and malformed IDs
  do not become exact matches.

The check verifies both paths against fictional records, including a DOI with
resolver-encoded punctuation, the no-saved-paper case and preserved search
ranking/filtering. Search stays local, returns the same result fields, changes
no stored records, and sends no requests.

```sh
cd sidekick
node --test tests/workspace-reference-portability.test.js tests/workspace-identifier-search.test.js tests/workspace-shell.test.js
```
