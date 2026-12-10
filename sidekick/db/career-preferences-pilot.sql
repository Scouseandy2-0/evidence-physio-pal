-- Local/disposable pilot only; deliberately outside normal migrations.
-- No activation on the protected preview is authorised by this file.
CREATE TABLE IF NOT EXISTS account_career_preferences (
 account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 choice TEXT NOT NULL CHECK(choice IN ('','student','professional','advanced')),
 revision INTEGER NOT NULL CHECK(revision > 0)
);
