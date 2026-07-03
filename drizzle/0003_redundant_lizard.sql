PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`program_id` text,
	`name` text NOT NULL,
	`order_index` integer NOT NULL,
	`goal_weekday` integer,
	`always_include` integer DEFAULT false NOT NULL,
	`notes` text,
	FOREIGN KEY (`program_id`) REFERENCES `programs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_templates`("id", "program_id", "name", "order_index", "goal_weekday", "always_include", "notes") SELECT "id", "program_id", "name", "order_index", "goal_weekday", "always_include", "notes" FROM `templates`;--> statement-breakpoint
DROP TABLE `templates`;--> statement-breakpoint
ALTER TABLE `__new_templates` RENAME TO `templates`;--> statement-breakpoint
PRAGMA foreign_keys=ON;