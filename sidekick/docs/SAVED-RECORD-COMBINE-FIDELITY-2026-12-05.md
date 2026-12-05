# Saved records: combine and find

Development-only changes exercised using fictional data:

1. Combining two copies of the same saved paper fills missing indexed
   bibliography and carries over labelled full-text access routes. Existing
   populated fields and the preferred link stay primary. If the two lists
   exceed the supported limit, the merge stops rather than truncating one.
2. A combined paper can recover missing indexed abstract text. Explicit
   PubMed provenance is attached only to blank or exactly matching text;
   the current verified snapshot, including a recorded absence, is not
   overwritten. Retraction warnings remain sticky.
3. Combining the same device or backup copy again does not repeat a note or
   collection annotation. Distinct text, including a shared prefix or
   multiline note, is kept.
4. Workspace Search finds standalone CPD entries using a PMID or DOI from an
   exact Source field, even without an attached saved paper. It does not
   convert prose mentions into links or override an existing formal reference.

Verification: 29 targeted tests passed covering combine fidelity, identifier
search and backup compatibility. The tests exercise the same merge/search
functions used by the app and include a real JSON backup round trip. They do
not claim hosted, real-device or browser acceptance. Nothing was deployed.
