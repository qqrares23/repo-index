CREATE TABLE `repos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`full_name` text NOT NULL,
	`full_name_key` text NOT NULL,
	`previous_name` text,
	`category` text NOT NULL,
	`subcategory` text NOT NULL,
	`summary` text NOT NULL,
	`description` text NOT NULL,
	`highlights` text DEFAULT '[]' NOT NULL,
	`tags` text DEFAULT '[]' NOT NULL,
	`focus` text DEFAULT '[]' NOT NULL,
	`videos` text DEFAULT '[]' NOT NULL,
	`stars` integer,
	`pushed_at` text,
	`github_created_at` text,
	`source` text NOT NULL,
	`source_detail` text,
	`likely` integer DEFAULT false NOT NULL,
	`notes` text,
	`added_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`stats_checked_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `repos_full_name_key_unique` ON `repos` (`full_name_key`);--> statement-breakpoint
CREATE INDEX `repos_category_idx` ON `repos` (`category`,`subcategory`);--> statement-breakpoint
CREATE INDEX `repos_stars_idx` ON `repos` (`stars`);--> statement-breakpoint
CREATE INDEX `repos_pushed_idx` ON `repos` (`pushed_at`);--> statement-breakpoint
CREATE INDEX `repos_previous_name_idx` ON `repos` (`previous_name`);--> statement-breakpoint
CREATE INDEX `repos_stats_checked_idx` ON `repos` (`stats_checked_at`);--> statement-breakpoint
CREATE TABLE `videos` (
	`number` integer PRIMARY KEY NOT NULL,
	`author` text NOT NULL,
	`kind` text NOT NULL,
	`url` text NOT NULL
);
