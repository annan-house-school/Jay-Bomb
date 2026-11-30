CREATE TABLE `party_members` (
	`key` text PRIMARY KEY NOT NULL,
	`room` text NOT NULL,
	`player` text NOT NULL,
	`slot` integer NOT NULL,
	`status` text NOT NULL,
	`session` text DEFAULT '' NOT NULL,
	`muted` integer DEFAULT 0 NOT NULL,
	`invited_by` integer,
	`updated` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `party_signals` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`room` text NOT NULL,
	`sender` integer NOT NULL,
	`target` integer NOT NULL,
	`sender_session` text NOT NULL,
	`target_session` text NOT NULL,
	`payload` text NOT NULL,
	`created` integer NOT NULL
);
