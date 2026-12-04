-- OFFLINE REHEARSAL ONLY. Never applied to hosted D1 or app migrations.
CREATE TABLE operator_jobs (
 job_id TEXT PRIMARY KEY,
 account_ref TEXT NOT NULL,
 request_ref TEXT NOT NULL UNIQUE,
 checked_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL,
 version INTEGER NOT NULL DEFAULT 0,
 state TEXT NOT NULL CHECK(state IN ('reserved','delivering','delivered','needs_reconciliation','revoked','completed'))
);
CREATE UNIQUE INDEX operator_one_open_job ON operator_jobs(account_ref)
 WHERE state NOT IN ('revoked','completed');
CREATE TABLE operator_audit (
 sequence INTEGER PRIMARY KEY,
 job_id TEXT NOT NULL,
 event TEXT NOT NULL CHECK(event IN ('reserved','delivering','delivered','needs_reconciliation','revoked','completed')),
 occurred_at INTEGER NOT NULL,
 version INTEGER NOT NULL
);
