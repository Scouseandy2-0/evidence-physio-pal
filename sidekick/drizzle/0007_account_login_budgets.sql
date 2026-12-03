-- Strict account budget: one atomic counter shared across Worker instances.
-- Store only a hash of the normalised identity, never the email/password/IP.
CREATE TABLE account_login_budgets (
 identity_hash text PRIMARY KEY NOT NULL,
 window_started_at integer NOT NULL,
 attempts integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX account_login_budgets_expiry ON account_login_budgets(window_started_at);
