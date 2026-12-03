-- Internal one-statement marker: a verified same-password KDF upgrade must not
-- revoke sessions or emergency/email recovery. User password changes keep zero.
ALTER TABLE accounts ADD COLUMN password_rehash_only integer NOT NULL DEFAULT 0 CHECK(password_rehash_only IN (0,1));
--> statement-breakpoint
DROP TRIGGER accounts_revoke_sessions_on_password_change;
--> statement-breakpoint
CREATE TRIGGER accounts_revoke_sessions_on_password_change
AFTER UPDATE OF password_hash ON accounts
WHEN OLD.password_hash IS NOT NEW.password_hash AND NEW.password_rehash_only = 0
BEGIN
 UPDATE account_sessions SET revoked_at = NEW.updated_at
 WHERE account_id = NEW.id AND revoked_at IS NULL;
 UPDATE accounts SET recovery_code_hash = NULL
 WHERE id = NEW.id AND recovery_code_hash IS NOT NULL;
END;
--> statement-breakpoint
DROP TRIGGER accounts_invalidate_email_recovery;
--> statement-breakpoint
CREATE TRIGGER accounts_invalidate_email_recovery
AFTER UPDATE OF password_hash, email, role, disabled_at ON accounts
WHEN (OLD.password_hash IS NOT NEW.password_hash AND NEW.password_rehash_only = 0)
 OR OLD.email IS NOT NEW.email OR OLD.role IS NOT NEW.role OR OLD.disabled_at IS NOT NEW.disabled_at
BEGIN
 UPDATE accounts SET email_reset_hash = NULL, email_reset_expires_at = NULL WHERE id = NEW.id;
END;
--> statement-breakpoint
CREATE TRIGGER accounts_finish_password_rehash
AFTER UPDATE OF password_hash ON accounts
WHEN NEW.password_rehash_only = 1
BEGIN
 UPDATE accounts SET password_rehash_only = 0 WHERE id = NEW.id;
END;
