CREATE TABLE `room_members` (
	`key` text PRIMARY KEY NOT NULL,
	`room` text NOT NULL,
	`player` text NOT NULL,
	`slot` integer NOT NULL,
	`profile` text NOT NULL,
	`ready` integer DEFAULT 0 NOT NULL,
	`input` text DEFAULT '{}' NOT NULL,
	`claimed` integer DEFAULT 0 NOT NULL,
	`updated` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`host` text NOT NULL,
	`mode` text NOT NULL,
	`phase` text DEFAULT 'lobby' NOT NULL,
	`arena` text DEFAULT 'forest' NOT NULL,
	`start_at` integer,
	`state` text DEFAULT '{}' NOT NULL,
	`updated` integer NOT NULL
);
