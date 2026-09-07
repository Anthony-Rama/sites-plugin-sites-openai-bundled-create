import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createLocalD1 } from "../scripts/local-d1.mjs";
import {
  fingerprintMetrics,
  getProfileHistory,
  sanitizeAuditMetadata,
  saveProfileSnapshot,
  shouldPersistSnapshot,
  snapshotMetrics
} from "../src/data/snapshot-repository.mjs";

function profileSummary(overrides = {}) {
  return {
    account: {
      membershipType: 3,
      membershipId: "4611686018467000000",
      displayName: "Guardian#1234",
      membershipTypeName: "Steam"
    },
    totals: {
      highestPower: 2010,
      triumphScore: 12345,
      collectionPercent: 72
    },
    activity: {
      raidClears: 22,
      dungeons: 14,
      pveKills: 987654,
      pvpKd: 1.24
    },
    commendations: { totalScore: 450 },
    ...overrides
  };
}

test("snapshot metrics are finite and stable", () => {
  const metrics = snapshotMetrics(profileSummary());
  assert.deepEqual(metrics, {
    power: 2010,
    triumphScore: 12345,
    collectionPercent: 72,
    raidClears: 22,
    dungeonClears: 14,
    pveKills: 987654,
    pvpKd: 1.24,
    commendationScore: 450
  });
  assert.equal(fingerprintMetrics(metrics), "2010:12345:72:22:14:987654:1.24:450");
});

test("snapshot policy records changes and periodic unchanged samples", () => {
  const latest = { captured_at: "2026-09-07T12:00:00.000Z", fingerprint: "same" };
  assert.equal(shouldPersistSnapshot(null, "same", Date.parse("2026-09-07T13:00:00.000Z")), true);
  assert.equal(shouldPersistSnapshot(latest, "changed", Date.parse("2026-09-07T13:00:00.000Z")), true);
  assert.equal(shouldPersistSnapshot(latest, "same", Date.parse("2026-09-07T13:00:00.000Z")), false);
  assert.equal(shouldPersistSnapshot(latest, "same", Date.parse("2026-09-07T18:00:00.000Z")), true);
});

test("audit metadata drops arbitrary and sensitive fields", () => {
  assert.deepEqual(sanitizeAuditMetadata({
    status: 200,
    persisted: true,
    apiKey: "must-not-survive",
    upstreamPayload: { private: true }
  }), { status: 200, persisted: true });
});

test("SQLite adapter persists, deduplicates, and reads ordered history", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "guardian-ledger-test-"));
  try {
    const db = createLocalD1(path.join(directory, "test.sqlite"));
    const base = profileSummary();
    const first = await saveProfileSnapshot(db, base, new Date("2026-09-07T12:00:00.000Z"));
    const duplicate = await saveProfileSnapshot(db, base, new Date("2026-09-07T13:00:00.000Z"));
    const changed = await saveProfileSnapshot(db, profileSummary({
      ...base,
      totals: { ...base.totals, highestPower: 2011 }
    }), new Date("2026-09-07T14:00:00.000Z"));
    const history = await getProfileHistory(db, 3, base.account.membershipId, 20);

    assert.deepEqual(first, { persisted: true, reason: "created" });
    assert.deepEqual(duplicate, { persisted: false, reason: "unchanged_within_window" });
    assert.deepEqual(changed, { persisted: true, reason: "created" });
    assert.equal(history.length, 2);
    assert.equal(history[0].power, 2010);
    assert.equal(history[1].power, 2011);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

