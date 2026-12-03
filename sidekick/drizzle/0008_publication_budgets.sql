-- Shared, atomic signed-in search/abstract quotas. Pseudonymous account hash only.
CREATE TABLE publication_budgets (
 subject_hash text PRIMARY KEY NOT NULL,
 minute_started_at integer NOT NULL,
 minute_requests integer NOT NULL,
 day_started_at integer NOT NULL,
 day_requests integer NOT NULL,
 updated_at integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX publication_budgets_expiry ON publication_budgets(updated_at);
