CREATE TABLE `matches` (
	`id` text PRIMARY KEY NOT NULL,
	`host` text NOT NULL,
	`guest` text,
	`mode` text NOT NULL,
	`state` text NOT NULL,
	`input` text DEFAULT '{}' NOT NULL,
	`updated` integer NOT NULL,
	`rewarded` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `players` (
	`id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL
);
