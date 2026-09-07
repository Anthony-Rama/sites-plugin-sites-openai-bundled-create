import { index, integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const guardianProfiles = sqliteTable("guardian_profiles", {
  membershipType: integer("membership_type").notNull(),
  membershipId: text("membership_id").notNull(),
  displayName: text("display_name").notNull(),
  platformName: text("platform_name").notNull(),
  firstSeenAt: text("first_seen_at").notNull(),
  lastSeenAt: text("last_seen_at").notNull()
}, (table) => [
  primaryKey({ columns: [table.membershipType, table.membershipId] })
]);

export const profileSnapshots = sqliteTable("profile_snapshots", {
  id: text("id").primaryKey(),
  membershipType: integer("membership_type").notNull(),
  membershipId: text("membership_id").notNull(),
  capturedAt: text("captured_at").notNull(),
  fingerprint: text("fingerprint").notNull(),
  power: integer("power").notNull(),
  triumphScore: integer("triumph_score").notNull(),
  collectionPercent: integer("collection_percent").notNull(),
  raidClears: integer("raid_clears").notNull(),
  dungeonClears: integer("dungeon_clears").notNull(),
  pveKills: integer("pve_kills").notNull(),
  pvpKd: real("pvp_kd").notNull(),
  commendationScore: integer("commendation_score").notNull()
}, (table) => [
  index("idx_profile_snapshots_subject_time").on(
    table.membershipType,
    table.membershipId,
    table.capturedAt
  )
]);

export const auditEvents = sqliteTable("audit_events", {
  id: text("id").primaryKey(),
  requestId: text("request_id").notNull(),
  eventType: text("event_type").notNull(),
  subjectKey: text("subject_key"),
  outcome: text("outcome").notNull(),
  durationMs: integer("duration_ms").notNull(),
  metadataJson: text("metadata_json").notNull(),
  createdAt: text("created_at").notNull()
}, (table) => [
  index("idx_audit_events_created_at").on(table.createdAt),
  index("idx_audit_events_subject_time").on(table.subjectKey, table.createdAt)
]);

