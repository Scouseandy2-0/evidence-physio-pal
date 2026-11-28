CREATE TABLE `billing_events` (
	`event_id` text PRIMARY KEY NOT NULL,
	`received_at` integer NOT NULL
);
--> statement-breakpoint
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
--> statement-breakpoint
CREATE UNIQUE INDEX `memberships_stripe_customer_id_unique` ON `memberships` (`stripe_customer_id`);