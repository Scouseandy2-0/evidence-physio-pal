-- Rehearsal schema only. Not in drizzle and not applied to any hosted database.
CREATE TABLE sms_recovery_attempts (
 job_id TEXT PRIMARY KEY NOT NULL,
 recipient_key TEXT NOT NULL,
 utc_day TEXT NOT NULL,
 utc_month TEXT NOT NULL,
 reserved_at INTEGER NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('reserved','accepted','delivered','failed','unknown'))
);
CREATE INDEX sms_recovery_attempts_day ON sms_recovery_attempts(utc_day);
CREATE INDEX sms_recovery_attempts_month ON sms_recovery_attempts(utc_month);
CREATE INDEX sms_recovery_attempts_recipient ON sms_recovery_attempts(recipient_key,reserved_at);
