-- Optional D1 schema for an isolated, fictional notice QA database only.
-- Deliberately outside the release/production migration directory.
CREATE TABLE billing_cancel_notice_state (
  fixture_run TEXT NOT NULL CHECK(length(fixture_run) = 24),
  subscription_id TEXT NOT NULL,
  source_event_id TEXT NOT NULL,
  provider_revision INTEGER NOT NULL,
  scheduled_end INTEGER,
  PRIMARY KEY(fixture_run, subscription_id)
);
CREATE TABLE billing_cancel_notices (
  fixture_run TEXT NOT NULL CHECK(length(fixture_run) = 24),
  subscription_id TEXT NOT NULL,
  source_event_id TEXT NOT NULL,
  scheduled_end INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending', 'withdrawn', 'dry_run_verified')),
  PRIMARY KEY(fixture_run, subscription_id, source_event_id)
);
CREATE TRIGGER billing_cancel_notice_created
AFTER INSERT ON billing_cancel_notice_state WHEN NEW.scheduled_end IS NOT NULL
BEGIN
  INSERT INTO billing_cancel_notices (fixture_run, subscription_id, source_event_id, scheduled_end)
    VALUES (NEW.fixture_run, NEW.subscription_id, NEW.source_event_id, NEW.scheduled_end);
END;
CREATE TRIGGER billing_cancel_notice_changed
AFTER UPDATE ON billing_cancel_notice_state
WHEN OLD.scheduled_end IS NOT NEW.scheduled_end
BEGIN
  UPDATE billing_cancel_notices SET status = 'withdrawn'
    WHERE fixture_run = NEW.fixture_run AND subscription_id = NEW.subscription_id AND status = 'pending';
  INSERT INTO billing_cancel_notices (fixture_run, subscription_id, source_event_id, scheduled_end)
    SELECT NEW.fixture_run, NEW.subscription_id, NEW.source_event_id, NEW.scheduled_end
    WHERE NEW.scheduled_end IS NOT NULL;
END;
