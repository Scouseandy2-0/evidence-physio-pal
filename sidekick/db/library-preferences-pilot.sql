-- Additive and independently deployable only after the protected pilot is approved.
-- Not part of the normal migration pipeline. Never apply to the existing preview for local QA.
CREATE TABLE IF NOT EXISTS account_library_preferences (
  account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  choice TEXT NOT NULL CHECK(choice IN ('','nhs','athens')),
  revision INTEGER NOT NULL CHECK(revision > 0)
);
