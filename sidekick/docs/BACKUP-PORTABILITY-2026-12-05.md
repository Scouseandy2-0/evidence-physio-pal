# Learning backup portability

The existing **Import a backup** action can now open the workspace inside a
recognised **Export account data** file, too. It still goes through the normal
merge review before changing any records. Only learning records are
passed to the importer; the original account's identity, paid membership,
revision marker and privacy history are not imported. Use a workspace-only
backup if you don't need the extra personal information in an account export.
A download with no saved workspace or an unrecognised format is not merged.

Two validation changes prevent silent loss during import. An explicitly null
nested collection cannot turn into an empty one, and string or numeric
true/false values cannot silently turn off a retraction or open-access flag.
Older exports can still omit optional fields, and supported explicit nulls
such as a missing individual full-text link are unchanged.

Typical workspace backups remain formatted for reading. For a deeply nested
workspace near the 2 MB account limit, JSON indentation can make the file
exceed the 4 MB import limit. The exporter now uses compact JSON when necessary.
No fields are removed; unusually large device recovery data is still kept
intact and may still need to be reduced in a copy before import.

Verification: `node --test tests/backup*.test.js` passed 18 tests. The account
compatibility test read a real handler response from fictional SQLite and
round-tripped the learning data without copying private envelope fields. The
large fixture retained all 8,900 revision cards and stayed under both limits
after formatting. No hosted account, device import, billing or schema change.
