CREATE TABLE `players` (
	`key` text PRIMARY KEY NOT NULL,
	`nickname` text NOT NULL,
	`best` integer DEFAULT 0 NOT NULL,
	`level` integer DEFAULT 1 NOT NULL,
	`updated` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `top_scores` ON `players` (`best`,`level`);
CREATE TABLE `attempts` (
	`bucket` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `expired_attempts` ON `attempts` (`expires`);
ALTER TABLE `players` ADD `rank_level` integer;--> statement-breakpoint
ALTER TABLE `players` ADD `rank_score` integer;--> statement-breakpoint
CREATE INDEX `stage_ranking` ON `players` (`rank_level`,`rank_score`);
--> statement-breakpoint
ALTER TABLE `players` ADD `target` integer;
