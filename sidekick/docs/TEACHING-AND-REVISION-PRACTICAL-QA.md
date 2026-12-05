# Personal teaching and revision usability checks

1. Teaching exports count clear timed agenda items and say what is over,
   under or unaccounted for. Every timed item should start with a duration
   such as `5 min: Discuss the source`. Unrecognised lines remain in the
   plan and are not treated as zero minutes or completed teaching.
2. Teaching exports give facilitators a source-check summary: recorded full
   text, abstract only, not read and no recorded basis, plus a warning for any
   source marked as retracted. This is neither an evidence quality judgement
   nor clinical approval.
3. Revision filters accept exact PMIDs, official paper links and DOI resolver
   links from attached snapshots. Identifiers appearing only in the card's
   notes do not change its source. Ordinary text and recall-rating filters
   remain available, and all records stay local.
4. Markdown, Word and PDF revision exports group practice questions before
   the full answers and source section. Answers remain present in the export;
   this is not an answer-free file. Word uses nested headings for answer
   entries.
5. The app preserves the last recall rating and review time when a saved
   revision edit changes only line endings, trailing whitespace, outer
   whitespace or Unicode composition. It keeps the exact newly saved text
   and edit date. Substantive wording or source changes still reset the
   current rating, with prior attempt count preserved.

```sh
cd sidekick
node --test tests/teaching-and-revision-practical.test.js tests/{teaching,study,learning-record-quality,learning-workflows,learning-backup-roundtrip,study-source-integrity,learning-ui}.test.js
```

The checks use fictional records, verify generated Markdown/Word/PDF output
and run the existing local learning screen harness. They don't modify supplied
clinical content, use live records or claim desktop/real-device acceptance.
