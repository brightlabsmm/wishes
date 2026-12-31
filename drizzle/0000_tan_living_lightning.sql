CREATE TABLE `lights` (
	`id` text PRIMARY KEY NOT NULL,
	`at` integer NOT NULL,
	`color` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `time_idx` ON `lights` (`at`);