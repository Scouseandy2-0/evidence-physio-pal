-- Opt-in only. Apply to a disposable multi-account QA database, not automatically.
CREATE TABLE IF NOT EXISTS account_learning_preferences (
  account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  goal_minutes INTEGER NOT NULL CHECK(goal_minutes IN (0,30,60,120,240,480)),
  unit_bookmarks TEXT NOT NULL CHECK(length(unit_bookmarks) <= 1024),
  pack_bookmarks TEXT NOT NULL CHECK(length(pack_bookmarks) <= 1024),
  revision INTEGER NOT NULL CHECK(revision > 0)
);
