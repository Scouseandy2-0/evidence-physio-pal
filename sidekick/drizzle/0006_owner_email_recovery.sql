ALTER TABLE accounts ADD COLUMN email_reset_hash TEXT;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN email_reset_expires_at INTEGER;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN email_reset_sent_at INTEGER;
--> statement-breakpoint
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
