# CPD and portfolio usability checks

1. CPD search finds every typed word across the entry's fields regardless of
   case, accents or word order. The exports use the same filtered selection.
2. The review counter, date filter, review checklist, and exported review
   labels share date validation. Missing dates, impossible dates and dates
   earlier than the learning activity count as undated; the saved notes
   aren't changed.
3. An appraisal enters the evidence appendix only when the selected CPD
   entry's explicit appraisal ID and linked paper both match. Mismatches
   retain the reflection (including its recorded reading basis) and label
   the notes unavailable. They don't include unrelated paper metadata.
4. A printable HTML portfolio with multiple entries offers a jump list with
   dates and titles, unique local focusable targets, and no links to excluded
   entries. The jump list is hidden when printed.
5. The Word file uses first-level navigation headings for the main sections and
   second-level headings for the individual reflection and appraisal entries.

```sh
cd sidekick
node --test tests/cpd-portfolio-practical.test.js tests/{portfolio,filtered-portfolio,portfolio-reference-resolution,portfolio-export-navigation,portfolio-exports,appraisal-reflection-portability,learning-workflows}.test.js
```

Tests used fictional local records and inspect generated HTML and actual
OOXML/PDF artifacts. No desktop Word, Safari, iPhone or VoiceOver session was
run for this change. No records were written or external services contacted.
