ALTER TABLE accounts ADD COLUMN recovery_code_hash TEXT;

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
