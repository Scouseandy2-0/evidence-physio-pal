-- Integrated fictional QA issuer bookkeeping. NOT an app migration.
CREATE TABLE operator_grant_jobs (
 id TEXT PRIMARY KEY, account_id TEXT NOT NULL, request_ref TEXT NOT NULL UNIQUE,
 proof_hash TEXT NOT NULL, epoch INTEGER NOT NULL, issued_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL, state TEXT NOT NULL CHECK(state IN ('issued','revoked'))
);
CREATE UNIQUE INDEX operator_grant_active ON operator_grant_jobs(account_id) WHERE state='issued';
CREATE TABLE operator_grant_audit (
 job_id TEXT NOT NULL, event TEXT NOT NULL CHECK(event IN ('issued','revoked')),
 occurred_at INTEGER NOT NULL, PRIMARY KEY(job_id,event)
);
