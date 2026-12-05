# RIS reference portability

The Library RIS export now retains volume, issue, publication date, and
pagination from saved PubMed metadata, alongside the existing journal, ordered
authors, PMID and literal DOI. A verified full or month-precision date uses
`DA`; `PY` retains the indexed publication year, falling back to the date's year
only when no valid year is supplied. A clear page range uses `SP` and `EP`.
Article numbers and irregular page values stay intact in `SP`, with no invented
end page. Optional metadata that isn't available is omitted. The mappings
were checked against [Zotero's RIS translator](https://github.com/zotero/translators/blob/master/RIS.js).

The export owns all line delimiters and emits only single-line field values.
Control and separator characters in metadata cannot insert new RIS fields.
PMIDs are validated before constructing canonical PubMed record links; the
export does not trust arbitrary stored URLs. A missing or malformed DOI is
not exported and valid literal DOI punctuation is not rewritten.

The local tests exercise indexed metadata through workspace validation, actual
output from the Library serializer, multiple complete record boundaries, and
hostile delimiter/link inputs. No outside metadata service or desktop
reference manager was contacted. This does not repeat the earlier desktop
Zotero import or certify any new import in EndNote.

```sh
cd sidekick
node --test tests/ris-portability.test.js tests/research.test.js tests/research-integrity.test.js
```
