# CPD portfolio export navigation and readability

Four improvements apply to the existing export actions (no new upload or
conversion service):

1. **Time by activity type** reports counts and minutes for only the selected
   reflections in PDF, Word, Markdown and printable HTML. Plans and revision
   ratings still do not count as completed learning.
2. **Review-date checklist** sorts selected valid review dates and distinguishes
   dates due by export day from future dates. It does not schedule a reminder
   or claim a review has been completed.
3. **Inline references** give exact PubMed and DOI entries direct resolver links
   without treating a prose note or unrelated pasted site as a verified source.
   The source text and existing evidence linking and warnings are retained.
4. **Jump to a reflection** in multi-record PDF and Word points to the actual
   details in selected order. The generated internal destinations are numbered
   for the document and contain no account or record IDs.

Verification: 21 portfolio tests passed. Opened generated PDF and Word fixtures
using the existing independent inspection tool: two included reflections and
five excluded, four PDF pages, both expected PubMed links, internal PDF jumps
at the exact detail headings, and two valid internal Word bookmark targets.
Native Microsoft Word, the protected host and a real device were not tested
as part of this change. Only fictional records were used.

Technical references: [pdfmake document links](https://pdfmake.github.io/docs/0.3/document-definition-object/links/)
and [docx bookmarks](https://docx.js.org/api/classes/Bookmark.html).
