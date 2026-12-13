CREATE TABLE `workspaces` (
	`owner_id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`revision` integer NOT NULL,
	`updated_at` text NOT NULL
);
CREATE TABLE `billing_events` (
	`event_id` text PRIMARY KEY NOT NULL,
	`received_at` integer NOT NULL
);
CREATE TABLE `memberships` (
	`owner_id` text PRIMARY KEY NOT NULL,
	`trial_started_at` integer,
	`trial_ends_at` integer,
	`stripe_customer_id` text,
	`paid_until` integer,
	`risk_hold` integer DEFAULT 0 NOT NULL,
	`checked_at` integer DEFAULT 0 NOT NULL,
	`checkout_session_id` text,
	`checkout_until` integer
);
CREATE TABLE `privacy_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`contact_email` text NOT NULL,
	`kind` text NOT NULL,
	`status` text DEFAULT 'received' NOT NULL,
	`received_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`closed_at` integer,
	`open_key` text
);
CREATE TABLE `account_invites` (
	`id` text PRIMARY KEY NOT NULL,
	`code_hash` text NOT NULL,
	`email` text,
	`role` text DEFAULT 'member' NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`used_at` integer,
	`used_by` text
);
CREATE TABLE `account_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`last_seen_at` integer NOT NULL,
	`revoked_at` integer,
	`user_agent` text
);
CREATE TABLE `accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`display_name` text NOT NULL,
	`role` text DEFAULT 'member' NOT NULL,
	`password_hash` text NOT NULL,
	`password_salt` text NOT NULL,
	`password_iterations` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`disabled_at` integer
, recovery_code_hash TEXT, email_reset_hash TEXT, email_reset_expires_at INTEGER, email_reset_sent_at INTEGER);
CREATE TABLE account_login_budgets (
 identity_hash text PRIMARY KEY NOT NULL,
 window_started_at integer NOT NULL,
 attempts integer NOT NULL
);
CREATE TABLE publication_budgets (
 subject_hash text PRIMARY KEY NOT NULL,
 minute_started_at integer NOT NULL,
 minute_requests integer NOT NULL,
 day_started_at integer NOT NULL,
 day_requests integer NOT NULL,
 updated_at integer NOT NULL
);
CREATE TABLE passkey_accounts (
 account_id TEXT PRIMARY KEY NOT NULL,
 user_handle TEXT NOT NULL UNIQUE,
 mode TEXT NOT NULL DEFAULT 'legacy' CHECK(mode IN ('legacy','passkey')),
 epoch INTEGER NOT NULL DEFAULT 0,
 recovery_hash TEXT,
 recovery_issued_at INTEGER,
 recovery_operation TEXT,
 created_at INTEGER NOT NULL
, recovery_resume_hash TEXT, recovery_resume_until INTEGER);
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
CREATE TABLE passkey_sessions (
 token_hash TEXT PRIMARY KEY NOT NULL,
 account_id TEXT NOT NULL,
 epoch INTEGER NOT NULL,
 level TEXT NOT NULL CHECK(level IN ('passkey','enroll','recover')),
 authenticated_at INTEGER NOT NULL,
 credential_id TEXT
);
CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, applied_at TEXT NOT NULL);
CREATE UNIQUE INDEX `memberships_stripe_customer_id_unique` ON `memberships` (`stripe_customer_id`);
CREATE UNIQUE INDEX `privacy_requests_open_key_unique` ON `privacy_requests` (`open_key`);
CREATE INDEX `privacy_requests_owner` ON `privacy_requests` (`owner_id`,`received_at`);
CREATE INDEX `privacy_requests_status` ON `privacy_requests` (`status`,`received_at`);
CREATE UNIQUE INDEX `account_invites_code_hash_unique` ON `account_invites` (`code_hash`);
CREATE INDEX `account_invites_created` ON `account_invites` (`created_at`);
CREATE INDEX `account_sessions_account` ON `account_sessions` (`account_id`,`expires_at`);
CREATE UNIQUE INDEX `accounts_email_unique` ON `accounts` (`email`);
CREATE TRIGGER accounts_keep_active_owner_delete
BEFORE DELETE ON accounts
WHEN OLD.role = 'owner' AND OLD.disabled_at IS NULL
 AND NOT EXISTS (SELECT 1 FROM accounts WHERE role = 'owner' AND disabled_at IS NULL AND id != OLD.id)
BEGIN
 SELECT RAISE(ABORT, 'PSK_LAST_ACTIVE_OWNER');
END;
CREATE TRIGGER accounts_keep_active_owner_update
BEFORE UPDATE OF role, disabled_at ON accounts
WHEN OLD.role = 'owner' AND OLD.disabled_at IS NULL
 AND (NEW.role != 'owner' OR NEW.disabled_at IS NOT NULL)
 AND NOT EXISTS (SELECT 1 FROM accounts WHERE role = 'owner' AND disabled_at IS NULL AND id != OLD.id)
BEGIN
 SELECT RAISE(ABORT, 'PSK_LAST_ACTIVE_OWNER');
END;
CREATE TRIGGER accounts_revoke_sessions_on_password_change
AFTER UPDATE OF password_hash ON accounts
WHEN OLD.password_hash IS NOT NEW.password_hash
BEGIN
 UPDATE account_sessions
 SET revoked_at = NEW.updated_at
 WHERE account_id = NEW.id AND revoked_at IS NULL;
 UPDATE accounts SET recovery_code_hash = NULL
 WHERE id = NEW.id AND recovery_code_hash IS NOT NULL;
END;
CREATE TRIGGER accounts_invalidate_email_recovery
AFTER UPDATE OF password_hash, email, role, disabled_at ON accounts
WHEN OLD.password_hash IS NOT NEW.password_hash
 OR OLD.email IS NOT NEW.email
 OR OLD.role IS NOT NEW.role
 OR OLD.disabled_at IS NOT NEW.disabled_at
BEGIN
 UPDATE accounts
 SET email_reset_hash = NULL,
     email_reset_expires_at = NULL
 WHERE id = NEW.id;
END;
CREATE INDEX account_login_budgets_expiry ON account_login_budgets(window_started_at);
CREATE INDEX publication_budgets_expiry ON publication_budgets(updated_at);
CREATE INDEX passkey_credentials_account ON passkey_credentials(account_id);
CREATE INDEX passkey_challenges_expiry ON passkey_challenges(expires_at);
CREATE TRIGGER passkey_credentials_limit BEFORE INSERT ON passkey_credentials
WHEN (SELECT COUNT(*) FROM passkey_credentials WHERE account_id=NEW.account_id) >= 8
BEGIN SELECT RAISE(ABORT,'PSK_PASSKEY_LIMIT'); END;
CREATE TRIGGER passkey_no_password_downgrade BEFORE UPDATE OF mode ON passkey_accounts
WHEN OLD.mode='passkey' AND NEW.mode!='passkey'
BEGIN SELECT RAISE(ABORT,'PSK_NO_PASSWORD_DOWNGRADE'); END;
CREATE TRIGGER passkey_account_deleted AFTER DELETE ON accounts
BEGIN
 DELETE FROM passkey_credentials WHERE account_id=OLD.id;
 DELETE FROM passkey_challenges WHERE account_id=OLD.id;
 DELETE FROM passkey_sessions WHERE account_id=OLD.id;
 DELETE FROM passkey_accounts WHERE account_id=OLD.id;
END;
CREATE TRIGGER passkey_session_deleted AFTER DELETE ON account_sessions
BEGIN DELETE FROM passkey_sessions WHERE token_hash=OLD.token_hash; END;
CREATE TRIGGER passkey_account_security_change
AFTER UPDATE OF password_hash,email,role,disabled_at ON accounts
WHEN EXISTS(SELECT 1 FROM passkey_accounts WHERE account_id=NEW.id) AND
 (OLD.password_hash IS NOT NEW.password_hash OR OLD.email IS NOT NEW.email
 OR OLD.role IS NOT NEW.role OR OLD.disabled_at IS NOT NEW.disabled_at)
BEGIN
 UPDATE passkey_accounts SET epoch=epoch+1,recovery_hash=NULL,recovery_issued_at=NULL,
   recovery_resume_hash=NULL,recovery_resume_until=NULL WHERE account_id=NEW.id;
 UPDATE account_sessions SET revoked_at=NEW.updated_at WHERE account_id=NEW.id AND revoked_at IS NULL;
 DELETE FROM passkey_challenges WHERE account_id=NEW.id;
END;
