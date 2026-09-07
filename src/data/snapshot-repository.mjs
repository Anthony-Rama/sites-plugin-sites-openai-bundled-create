const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const MAX_SNAPSHOTS_PER_PROFILE = 40;
const initializedBindings = new WeakSet();

const schemaStatements = [
  `CREATE TABLE IF NOT EXISTS guardian_profiles (
    membership_type INTEGER NOT NULL,
    membership_id TEXT NOT NULL,
    display_name TEXT NOT NULL,
    platform_name TEXT NOT NULL,
    first_seen_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL,
    PRIMARY KEY (membership_type, membership_id)
  )`,
  `CREATE TABLE IF NOT EXISTS profile_snapshots (
    id TEXT PRIMARY KEY NOT NULL,
    membership_type INTEGER NOT NULL,
    membership_id TEXT NOT NULL,
    captured_at TEXT NOT NULL,
    fingerprint TEXT NOT NULL,
    power INTEGER NOT NULL,
    triumph_score INTEGER NOT NULL,
    collection_percent INTEGER NOT NULL,
    raid_clears INTEGER NOT NULL,
    dungeon_clears INTEGER NOT NULL,
    pve_kills INTEGER NOT NULL,
    pvp_kd REAL NOT NULL,
    commendation_score INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_profile_snapshots_subject_time
    ON profile_snapshots (membership_type, membership_id, captured_at)`,
  `CREATE TABLE IF NOT EXISTS audit_events (
    id TEXT PRIMARY KEY NOT NULL,
    request_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    subject_key TEXT,
    outcome TEXT NOT NULL,
    duration_ms INTEGER NOT NULL,
    metadata_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_audit_events_created_at
    ON audit_events (created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_audit_events_subject_time
    ON audit_events (subject_key, created_at)`,
  "PRAGMA optimize"
];

export async function initializeRepository(db) {
  if (!db || initializedBindings.has(db)) {
    return;
  }
  await db.batch(schemaStatements.map((sql) => db.prepare(sql)));
  initializedBindings.add(db);
}

export function snapshotMetrics(summary) {
  return {
    power: finiteInteger(summary?.totals?.highestPower),
    triumphScore: finiteInteger(summary?.totals?.triumphScore),
    collectionPercent: finiteInteger(summary?.totals?.collectionPercent),
    raidClears: finiteInteger(summary?.activity?.raidClears),
    dungeonClears: finiteInteger(summary?.activity?.dungeons),
    pveKills: finiteInteger(summary?.activity?.pveKills),
    pvpKd: finiteNumber(summary?.activity?.pvpKd),
    commendationScore: finiteInteger(summary?.commendations?.totalScore)
  };
}

export function fingerprintMetrics(metrics) {
  return [
    metrics.power,
    metrics.triumphScore,
    metrics.collectionPercent,
    metrics.raidClears,
    metrics.dungeonClears,
    metrics.pveKills,
    metrics.pvpKd,
    metrics.commendationScore
  ].join(":");
}

export function shouldPersistSnapshot(latest, fingerprint, nowMs) {
  if (!latest) {
    return true;
  }
  const ageMs = nowMs - Date.parse(latest.captured_at);
  return latest.fingerprint !== fingerprint || !Number.isFinite(ageMs) || ageMs >= SIX_HOURS_MS;
}

export async function saveProfileSnapshot(db, summary, now = new Date()) {
  if (!db) {
    return { persisted: false, reason: "database_unavailable" };
  }
  await initializeRepository(db);

  const membershipType = finiteInteger(summary?.account?.membershipType);
  const membershipId = String(summary?.account?.membershipId || "");
  if (!membershipId) {
    return { persisted: false, reason: "missing_subject" };
  }

  const capturedAt = now.toISOString();
  const metrics = snapshotMetrics(summary);
  const fingerprint = fingerprintMetrics(metrics);
  const latest = await db.prepare(`SELECT captured_at, fingerprint
      FROM profile_snapshots
      WHERE membership_type = ? AND membership_id = ?
      ORDER BY captured_at DESC
      LIMIT 1`)
    .bind(membershipType, membershipId)
    .first();

  if (!shouldPersistSnapshot(latest, fingerprint, now.getTime())) {
    return { persisted: false, reason: "unchanged_within_window" };
  }

  const profileStatement = db.prepare(`INSERT INTO guardian_profiles (
      membership_type, membership_id, display_name, platform_name, first_seen_at, last_seen_at
    ) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (membership_type, membership_id) DO UPDATE SET
      display_name = excluded.display_name,
      platform_name = excluded.platform_name,
      last_seen_at = excluded.last_seen_at`)
    .bind(
      membershipType,
      membershipId,
      String(summary?.account?.displayName || "Guardian"),
      String(summary?.account?.membershipTypeName || "Destiny"),
      capturedAt,
      capturedAt
    );
  const snapshotStatement = db.prepare(`INSERT INTO profile_snapshots (
      id, membership_type, membership_id, captured_at, fingerprint, power,
      triumph_score, collection_percent, raid_clears, dungeon_clears,
      pve_kills, pvp_kd, commendation_score
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(
      crypto.randomUUID(),
      membershipType,
      membershipId,
      capturedAt,
      fingerprint,
      metrics.power,
      metrics.triumphScore,
      metrics.collectionPercent,
      metrics.raidClears,
      metrics.dungeonClears,
      metrics.pveKills,
      metrics.pvpKd,
      metrics.commendationScore
    );
  const pruneStatement = db.prepare(`DELETE FROM profile_snapshots
    WHERE membership_type = ? AND membership_id = ? AND id NOT IN (
      SELECT id FROM profile_snapshots
      WHERE membership_type = ? AND membership_id = ?
      ORDER BY captured_at DESC
      LIMIT ?
    )`).bind(
    membershipType,
    membershipId,
    membershipType,
    membershipId,
    MAX_SNAPSHOTS_PER_PROFILE
  );

  await db.batch([profileStatement, snapshotStatement, pruneStatement]);
  return { persisted: true, reason: "created" };
}

export async function getProfileHistory(db, membershipType, membershipId, limit = 16) {
  if (!db) {
    return [];
  }
  await initializeRepository(db);
  const safeLimit = Math.max(1, Math.min(40, finiteInteger(limit) || 16));
  const result = await db.prepare(`SELECT
      captured_at AS capturedAt,
      power,
      triumph_score AS triumphScore,
      collection_percent AS collectionPercent,
      raid_clears AS raidClears,
      dungeon_clears AS dungeonClears,
      pve_kills AS pveKills,
      pvp_kd AS pvpKd,
      commendation_score AS commendationScore
    FROM profile_snapshots
    WHERE membership_type = ? AND membership_id = ?
    ORDER BY captured_at DESC
    LIMIT ?`)
    .bind(finiteInteger(membershipType), String(membershipId), safeLimit)
    .all();
  return (result?.results || []).reverse();
}

export async function recordAuditEvent(db, event) {
  if (!db) {
    return;
  }
  await initializeRepository(db);
  const metadata = sanitizeAuditMetadata(event?.metadata);
  await db.prepare(`INSERT INTO audit_events (
      id, request_id, event_type, subject_key, outcome, duration_ms, metadata_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(
      crypto.randomUUID(),
      String(event?.requestId || "unknown"),
      String(event?.eventType || "unknown"),
      event?.subjectKey ? String(event.subjectKey) : null,
      String(event?.outcome || "unknown"),
      Math.max(0, finiteInteger(event?.durationMs)),
      JSON.stringify(metadata),
      new Date().toISOString()
    )
    .run();
}

export function sanitizeAuditMetadata(metadata) {
  const source = metadata && typeof metadata === "object" ? metadata : {};
  const allowed = ["cacheHit", "persisted", "status", "errorCode", "resultCount"];
  return Object.fromEntries(allowed.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]));
}

function finiteInteger(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.round(number) : 0;
}

function finiteNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}
