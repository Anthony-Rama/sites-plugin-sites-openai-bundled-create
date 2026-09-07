CREATE TABLE `audit_events` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL,
	`event_type` text NOT NULL,
	`subject_key` text,
	`outcome` text NOT NULL,
	`duration_ms` integer NOT NULL,
	`metadata_json` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_audit_events_created_at` ON `audit_events` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_audit_events_subject_time` ON `audit_events` (`subject_key`,`created_at`);--> statement-breakpoint
CREATE TABLE `guardian_profiles` (
	`membership_type` integer NOT NULL,
	`membership_id` text NOT NULL,
	`display_name` text NOT NULL,
	`platform_name` text NOT NULL,
	`first_seen_at` text NOT NULL,
	`last_seen_at` text NOT NULL,
	PRIMARY KEY(`membership_type`, `membership_id`)
);
--> statement-breakpoint
CREATE TABLE `profile_snapshots` (
	`id` text PRIMARY KEY NOT NULL,
	`membership_type` integer NOT NULL,
	`membership_id` text NOT NULL,
	`captured_at` text NOT NULL,
	`fingerprint` text NOT NULL,
	`power` integer NOT NULL,
	`triumph_score` integer NOT NULL,
	`collection_percent` integer NOT NULL,
	`raid_clears` integer NOT NULL,
	`dungeon_clears` integer NOT NULL,
	`pve_kills` integer NOT NULL,
	`pvp_kd` real NOT NULL,
	`commendation_score` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_profile_snapshots_subject_time` ON `profile_snapshots` (`membership_type`,`membership_id`,`captured_at`);
--> statement-breakpoint
PRAGMA optimize;
