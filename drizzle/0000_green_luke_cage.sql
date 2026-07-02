CREATE TABLE `exercise_slots` (
	`id` text PRIMARY KEY NOT NULL,
	`template_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`order_index` integer NOT NULL,
	`sets` integer NOT NULL,
	`floor_reps` integer NOT NULL,
	`max_reps` integer NOT NULL,
	`rest_seconds` integer NOT NULL,
	`weight_increment` real NOT NULL,
	`starting_weight` real,
	`deload_after_stalls` integer DEFAULT 3 NOT NULL,
	`deload_percent` real DEFAULT 10 NOT NULL,
	`warmup_scheme` text DEFAULT 'none' NOT NULL,
	`warmup_sets` text,
	`notes` text,
	FOREIGN KEY (`template_id`) REFERENCES `templates`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`category` text,
	`exrx_url` text,
	`equipment_type` text,
	`is_custom` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `programs` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`created_at` integer NOT NULL,
	`archived_at` integer
);
--> statement-breakpoint
CREATE TABLE `set_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`exercise_slot_id` text,
	`exercise_id` text,
	`set_index` integer NOT NULL,
	`weight` real NOT NULL,
	`reps` integer NOT NULL,
	`is_warmup` integer DEFAULT false NOT NULL,
	`rest_started_at` integer,
	`rest_duration` integer,
	`superset_group_id` text,
	`completed_at` integer NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `workout_sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`exercise_slot_id`) REFERENCES `exercise_slots`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`units` text DEFAULT 'kg' NOT NULL,
	`default_rest_seconds` integer DEFAULT 120 NOT NULL,
	`vibrate_on_rest_end` integer DEFAULT true NOT NULL,
	`schema_version` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `templates` (
	`id` text PRIMARY KEY NOT NULL,
	`program_id` text NOT NULL,
	`name` text NOT NULL,
	`order_index` integer NOT NULL,
	`goal_weekday` integer,
	`always_include` integer DEFAULT false NOT NULL,
	`notes` text,
	FOREIGN KEY (`program_id`) REFERENCES `programs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `workout_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`program_id` text,
	`template_id` text,
	`started_at` integer NOT NULL,
	`completed_at` integer,
	`status` text DEFAULT 'active' NOT NULL,
	FOREIGN KEY (`program_id`) REFERENCES `programs`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`template_id`) REFERENCES `templates`(`id`) ON UPDATE no action ON DELETE set null
);
