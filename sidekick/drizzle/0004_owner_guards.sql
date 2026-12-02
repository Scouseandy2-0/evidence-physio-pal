-- Enforce the invariant at mutation time, including concurrent API requests.
-- Account deletion uses a transactional D1 batch, so an aborted deletion also
-- rolls back deletion of workspace, membership and session rows.
CREATE TRIGGER accounts_keep_active_owner_delete
BEFORE DELETE ON accounts
WHEN OLD.role = 'owner' AND OLD.disabled_at IS NULL
 AND NOT EXISTS (SELECT 1 FROM accounts WHERE role = 'owner' AND disabled_at IS NULL AND id != OLD.id)
BEGIN
 SELECT RAISE(ABORT, 'PSK_LAST_ACTIVE_OWNER');
END;
--> statement-breakpoint
CREATE TRIGGER accounts_keep_active_owner_update
BEFORE UPDATE OF role, disabled_at ON accounts
WHEN OLD.role = 'owner' AND OLD.disabled_at IS NULL
 AND (NEW.role != 'owner' OR NEW.disabled_at IS NOT NULL)
 AND NOT EXISTS (SELECT 1 FROM accounts WHERE role = 'owner' AND disabled_at IS NULL AND id != OLD.id)
BEGIN
 SELECT RAISE(ABORT, 'PSK_LAST_ACTIVE_OWNER');
END;
