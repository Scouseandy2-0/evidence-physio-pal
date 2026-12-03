-- Preserve one-use recovery while allowing an identical, browser-identified
-- request to resume after a lost HTTP response. No raw recovery/session secret.
ALTER TABLE passkey_accounts ADD COLUMN recovery_resume_hash TEXT;
ALTER TABLE passkey_accounts ADD COLUMN recovery_resume_until INTEGER;
DROP TRIGGER passkey_account_security_change;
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
