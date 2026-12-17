-- Detached, separately gated PUBLIC identity store. Not a Drizzle migration.
-- No existing preview identity or email is copied here. Verified identity
-- creation and passkey enrolment must use the eventual trusted public enrolment.
-- Receipts are written only by a separately reviewed verified public enrolment
-- flow; forwarded headers and preview email values are not proof.
CREATE TABLE public_email_verification_receipts (
  id TEXT PRIMARY KEY NOT NULL, account_id TEXT NOT NULL,
  email TEXT NOT NULL CHECK(email=lower(trim(email))),
  verified_at INTEGER NOT NULL, provenance TEXT NOT NULL CHECK(provenance IN('public-email-challenge','trusted-identity-provider')),
  revoked_at INTEGER
);
CREATE TABLE public_accounts (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL UNIQUE CHECK(email=lower(trim(email))),
  verified_email TEXT CHECK(verified_email IS NULL OR verified_email=email),
  verified_at INTEGER,
  verification_reference TEXT UNIQUE REFERENCES public_email_verification_receipts(id),
  role TEXT NOT NULL CHECK(role IN ('member','owner','staff')),
  active INTEGER NOT NULL CHECK(active IN(0,1)),
  password_allowed INTEGER NOT NULL CHECK(password_allowed IN(0,1)),
  passkey_required INTEGER NOT NULL CHECK(passkey_required IN(0,1)),
  password_hash TEXT, password_salt TEXT, password_iterations INTEGER,
  credential_revision INTEGER NOT NULL DEFAULT 0 CHECK(credential_revision>=0),
  passkey_epoch INTEGER NOT NULL DEFAULT 0 CHECK(passkey_epoch>=0),
  reset_hash TEXT UNIQUE, reset_expiry INTEGER,
  reset_credential_revision INTEGER, reset_passkey_epoch INTEGER,
  last_request INTEGER, changed_at INTEGER NOT NULL,
  CHECK((verified_email IS NULL AND verified_at IS NULL AND verification_reference IS NULL)
     OR (verified_email=email AND verified_at IS NOT NULL AND verification_reference IS NOT NULL)),
  CHECK((password_hash IS NULL AND password_salt IS NULL AND password_iterations IS NULL)
     OR (password_hash GLOB 'scrypt-v1$*' AND password_salt IS NOT NULL AND password_iterations=0)),
  CHECK((reset_hash IS NULL AND reset_expiry IS NULL AND reset_credential_revision IS NULL AND reset_passkey_epoch IS NULL)
     OR (reset_hash IS NOT NULL AND reset_expiry IS NOT NULL AND reset_credential_revision IS NOT NULL AND reset_passkey_epoch IS NOT NULL))
);
CREATE TABLE public_account_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL, account_id TEXT NOT NULL REFERENCES public_accounts(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN('password','passkey')),
  credential_revision INTEGER NOT NULL, passkey_epoch INTEGER NOT NULL,
  created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, revoked_at INTEGER
);
CREATE INDEX public_sessions_by_account ON public_account_sessions(account_id,expires_at);
CREATE TABLE public_recovery_budgets (
  budget_key TEXT PRIMARY KEY NOT NULL, window_started INTEGER NOT NULL, attempts INTEGER NOT NULL CHECK(attempts>0)
);
CREATE INDEX public_recovery_budget_time ON public_recovery_budgets(window_started);
-- Any identity or password-policy change must carry an epoch/revision advance.
-- Fail closed if a future registration/account/passkey writer forgets it.
CREATE TRIGGER public_account_revision_guard BEFORE UPDATE ON public_accounts
WHEN NEW.id IS NOT OLD.id OR NEW.credential_revision<OLD.credential_revision OR NEW.passkey_epoch<OLD.passkey_epoch
 OR ((NEW.email IS NOT OLD.email OR NEW.verified_email IS NOT OLD.verified_email OR NEW.verified_at IS NOT OLD.verified_at
 OR NEW.verification_reference IS NOT OLD.verification_reference OR NEW.role IS NOT OLD.role OR NEW.active IS NOT OLD.active
 OR NEW.password_allowed IS NOT OLD.password_allowed OR NEW.passkey_required IS NOT OLD.passkey_required
 OR NEW.password_hash IS NOT OLD.password_hash OR NEW.password_salt IS NOT OLD.password_salt OR NEW.password_iterations IS NOT OLD.password_iterations)
 AND (NEW.credential_revision<=OLD.credential_revision OR NEW.passkey_epoch<=OLD.passkey_epoch))
BEGIN SELECT RAISE(ABORT,'Public credential revision required'); END;
CREATE TRIGGER public_account_epoch_change AFTER UPDATE ON public_accounts
WHEN NEW.credential_revision>OLD.credential_revision OR NEW.passkey_epoch>OLD.passkey_epoch
BEGIN
 UPDATE public_accounts SET reset_hash=NULL,reset_expiry=NULL,reset_credential_revision=NULL,reset_passkey_epoch=NULL WHERE id=NEW.id;
 UPDATE public_account_sessions SET revoked_at=CAST(unixepoch('subsec')*1000 AS INTEGER)
   WHERE account_id=NEW.id AND revoked_at IS NULL;
END;
-- Identity provenance cannot be repointed after proof creation.
CREATE TRIGGER public_email_receipt_immutable BEFORE UPDATE ON public_email_verification_receipts
WHEN NEW.id IS NOT OLD.id OR NEW.account_id IS NOT OLD.account_id OR NEW.email IS NOT OLD.email
 OR NEW.verified_at IS NOT OLD.verified_at OR NEW.provenance IS NOT OLD.provenance
 OR (OLD.revoked_at IS NOT NULL AND NEW.revoked_at IS NOT OLD.revoked_at)
BEGIN SELECT RAISE(ABORT,'Public email verification receipt is immutable'); END;
CREATE TRIGGER public_email_receipt_revocation AFTER UPDATE OF revoked_at ON public_email_verification_receipts
WHEN OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL
BEGIN
 UPDATE public_accounts SET verified_email=NULL,verified_at=NULL,verification_reference=NULL,
 credential_revision=credential_revision+1,passkey_epoch=passkey_epoch+1,
 changed_at=CAST(unixepoch('subsec')*1000 AS INTEGER) WHERE verification_reference=NEW.id;
END;
