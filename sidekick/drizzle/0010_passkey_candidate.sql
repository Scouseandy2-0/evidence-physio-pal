-- ADDITIVE ONLY. Independent of unaccepted KDF migration 0009. Disposable QA
-- first; never apply the whole migrations directory to the main preview.
CREATE TABLE passkey_accounts (
 account_id TEXT PRIMARY KEY NOT NULL,
 user_handle TEXT NOT NULL UNIQUE,
 mode TEXT NOT NULL DEFAULT 'legacy' CHECK(mode IN ('legacy','passkey')),
 epoch INTEGER NOT NULL DEFAULT 0,
 recovery_hash TEXT,
 recovery_issued_at INTEGER,
 recovery_operation TEXT,
 created_at INTEGER NOT NULL
);
CREATE TABLE passkey_credentials (
 id TEXT PRIMARY KEY NOT NULL,
 account_id TEXT NOT NULL,
 public_key TEXT NOT NULL,
 counter INTEGER NOT NULL CHECK(counter >= 0),
 device_type TEXT NOT NULL,
 backed_up INTEGER NOT NULL CHECK(backed_up IN (0,1)),
 transports TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 last_used_at INTEGER
);
CREATE INDEX passkey_credentials_account ON passkey_credentials(account_id);
CREATE TABLE passkey_challenges (
 id TEXT PRIMARY KEY NOT NULL,
 challenge TEXT NOT NULL UNIQUE,
 purpose TEXT NOT NULL CHECK(purpose IN ('register','login','reauth','invite')),
 account_id TEXT,
 session_hash TEXT,
 browser_hash TEXT NOT NULL,
 origin TEXT NOT NULL,
 rp_id TEXT NOT NULL,
 epoch INTEGER,
 payload TEXT,
 expires_at INTEGER NOT NULL
);
CREATE INDEX passkey_challenges_expiry ON passkey_challenges(expires_at);
CREATE TABLE passkey_sessions (
 token_hash TEXT PRIMARY KEY NOT NULL,
 account_id TEXT NOT NULL,
 epoch INTEGER NOT NULL,
 level TEXT NOT NULL CHECK(level IN ('passkey','enroll','recover')),
 authenticated_at INTEGER NOT NULL,
 credential_id TEXT
);
-- Bound the number of credentials even under simultaneous registrations.
CREATE TRIGGER passkey_credentials_limit BEFORE INSERT ON passkey_credentials
WHEN (SELECT COUNT(*) FROM passkey_credentials WHERE account_id=NEW.account_id) >= 8
BEGIN SELECT RAISE(ABORT,'PSK_PASSKEY_LIMIT'); END;
-- A rollback must preserve passkey-only policy. The safe rollback is a
-- compatible passkey build or maintenance, never the legacy password build.
CREATE TRIGGER passkey_no_password_downgrade BEFORE UPDATE OF mode ON passkey_accounts
WHEN OLD.mode='passkey' AND NEW.mode!='passkey'
BEGIN SELECT RAISE(ABORT,'PSK_NO_PASSWORD_DOWNGRADE'); END;
CREATE TRIGGER passkey_account_security_change
AFTER UPDATE OF password_hash,email,role,disabled_at ON accounts
WHEN EXISTS(SELECT 1 FROM passkey_accounts WHERE account_id=NEW.id) AND
 (OLD.password_hash IS NOT NEW.password_hash OR OLD.email IS NOT NEW.email
 OR OLD.role IS NOT NEW.role OR OLD.disabled_at IS NOT NEW.disabled_at)
BEGIN
 UPDATE passkey_accounts SET epoch=epoch+1,recovery_hash=NULL,recovery_issued_at=NULL WHERE account_id=NEW.id;
 UPDATE account_sessions SET revoked_at=NEW.updated_at WHERE account_id=NEW.id AND revoked_at IS NULL;
 DELETE FROM passkey_challenges WHERE account_id=NEW.id;
END;
CREATE TRIGGER passkey_account_deleted AFTER DELETE ON accounts
BEGIN
 DELETE FROM passkey_credentials WHERE account_id=OLD.id;
 DELETE FROM passkey_challenges WHERE account_id=OLD.id;
 DELETE FROM passkey_sessions WHERE account_id=OLD.id;
 DELETE FROM passkey_accounts WHERE account_id=OLD.id;
END;
CREATE TRIGGER passkey_session_deleted AFTER DELETE ON account_sessions
BEGIN DELETE FROM passkey_sessions WHERE token_hash=OLD.token_hash; END;
