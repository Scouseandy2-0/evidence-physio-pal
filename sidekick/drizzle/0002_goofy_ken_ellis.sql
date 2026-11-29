CREATE TABLE `privacy_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`contact_email` text NOT NULL,
	`kind` text NOT NULL,
	`status` text DEFAULT 'received' NOT NULL,
	`received_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`closed_at` integer,
	`open_key` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `privacy_requests_open_key_unique` ON `privacy_requests` (`open_key`);--> statement-breakpoint
CREATE INDEX `privacy_requests_owner` ON `privacy_requests` (`owner_id`,`received_at`);--> statement-breakpoint
CREATE INDEX `privacy_requests_status` ON `privacy_requests` (`status`,`received_at`);