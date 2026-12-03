-- Optional assisted migration, never a grant to a new or passkey-only account.
-- Only digests are stored; two independent proofs must reach the same person
-- through separately verified channels. There is no HTTP issuance endpoint.
CREATE TABLE passkey_migration_grants (
 account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 proof_hash TEXT NOT NULL UNIQUE CHECK(length(proof_hash)=43),
 realm TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL CHECK(expires_at>created_at AND expires_at-created_at<=900000)
);
--> statement-breakpoint
CREATE TRIGGER passkey_migration_grant_security_change
AFTER UPDATE OF password_hash,email,role,disabled_at ON accounts
WHEN OLD.password_hash IS NOT NEW.password_hash OR OLD.email IS NOT NEW.email
 OR OLD.role IS NOT NEW.role OR OLD.disabled_at IS NOT NEW.disabled_at
BEGIN
 DELETE FROM passkey_migration_grants WHERE account_id=NEW.id;
END;
--> statement-breakpoint
CREATE TRIGGER passkey_migration_grant_account_deleted AFTER DELETE ON accounts
BEGIN
 DELETE FROM passkey_migration_grants WHERE account_id=OLD.id;
END;
--> statement-breakpoint
CREATE TRIGGER passkey_migration_grant_verified_key
AFTER UPDATE OF last_used_at ON passkey_credentials
WHEN NEW.last_used_at IS NOT NULL AND OLD.last_used_at IS NULL
BEGIN
 DELETE FROM passkey_migration_grants WHERE account_id=NEW.account_id;
END;
