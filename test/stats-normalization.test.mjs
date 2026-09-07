import assert from "node:assert/strict";
import test from "node:test";
import {
  default as worker,
  enforceRateLimit,
  normalizeHistoricalStats,
  parseBungieName,
  summarizeActivity,
  summarizeSearchMemberships
} from "../src/worker.mjs";
import {
  aggregateProfiles,
  deduplicateCrossSaveProfiles,
  platformOptions,
  profileKey,
  resolveCrossSaveProfiles
} from "../public/assets/app.js";

test("responses include correlation and timing headers", async () => {
  const response = await worker.fetch(new Request("https://example.test/"), {}, {});
  assert.match(response.headers.get("x-request-id"), /^[0-9a-f-]{36}$/);
  assert.match(response.headers.get("server-timing"), /^app;dur=\d+$/);
});

function stat(value) {
  return { basic: { value } };
}

test("Bungie names require a display name and numeric discriminator", () => {
  assert.deepEqual(parseBungieName("Ada-1#0421"), {
    displayName: "Ada-1",
    displayNameCode: 421
  });
  assert.throws(() => parseBungieName("Ada-1"), /Guardian#1234/);
  assert.throws(() => parseBungieName("Ada-1#nope"), /Guardian#1234/);
});

test("search results preserve cross-save metadata for platform projection", () => {
  const memberships = summarizeSearchMemberships([{
    membershipType: 3,
    membershipId: "4611686018519616986",
    bungieGlobalDisplayName: "xLightingThiefx",
    bungieGlobalDisplayNameCode: 5491,
    isPublic: true,
    crossSaveOverride: 1,
    applicableMembershipTypes: [2, 3, 6, 1]
  }]);

  assert.deepEqual(memberships[0], {
    membershipType: 3,
    membershipTypeName: "Steam",
    membershipId: "4611686018519616986",
    displayName: "xLightingThiefx#5491",
    iconPath: null,
    isPublic: true,
    crossSaveOverride: 1,
    applicableMembershipTypes: [2, 3, 6, 1]
  });
});

test("expensive public endpoints enforce a bounded per-client request budget", () => {
  const request = new Request("https://example.test/api/stats", {
    headers: { "cf-connecting-ip": "203.0.113.50" }
  });
  for (let index = 0; index < 30; index += 1) {
    assert.doesNotThrow(() => enforceRateLimit(request, 1_000));
  }
  assert.throws(() => enforceRateLimit(request, 1_000), (error) => error.status === 429 && error.code === "rate_limited");
  assert.doesNotThrow(() => enforceRateLimit(request, 61_000));
});

test("account character histories aggregate additive values", () => {
  const history = normalizeHistoricalStats({
    characters: [
      { results: { raid: { allTime: { activitiesCleared: stat(4), kills: stat(100) } } } },
      { results: { raid: { allTime: { activitiesCleared: stat(7), kills: stat(250) } } } }
    ]
  });
  assert.equal(history.raid.allTime.activitiesCleared.basic.value, 11);
  assert.equal(history.raid.allTime.kills.basic.value, 350);
});

test("activity summary maps Bungie modes and derives PvP K/D", () => {
  const activity = summarizeActivity({
    raid: { allTime: { activitiesCleared: stat(18) } },
    dungeon: { allTime: { activitiesCleared: stat(9) } },
    story: { allTime: { activitiesCleared: stat(84) } },
    allPvE: { allTime: { kills: stat(1000), precisionKills: stat(250), weaponKillsBow: stat(80) } },
    allPvP: { allTime: { activitiesEntered: stat(60), kills: stat(300), deaths: stat(200) } }
  });
  assert.equal(activity.raidClears, 18);
  assert.equal(activity.dungeons, 9);
  assert.equal(activity.storyMissions, 84);
  assert.equal(activity.pveKills, 1000);
  assert.equal(activity.pvpKills, 300);
  assert.equal(activity.pvpDeaths, 200);
  assert.equal(activity.pvpKd, 1.5);
  assert.deepEqual(activity.weapons[0], { label: "Bow", value: 80 });
});

function profile({ type, id, platform, characterId, minutes, raids, pvpKills, pvpDeaths }) {
  return {
    account: {
      membershipType: type,
      membershipId: id,
      membershipTypeName: platform,
      displayName: "Guardian#1234",
      dateLastPlayed: "2026-09-07T12:00:00Z"
    },
    totals: { triumphScore: 100, collectionsAcquired: 20, collectionsVisible: 40 },
    collections: { visible: 40, acquired: 20, locked: 20, hidden: 2 },
    records: { visible: 10, completed: 6, redeemed: 5 },
    craftables: { visible: 4, unlocked: 2 },
    metrics: { tracked: 5, visible: 5 },
    commendations: { totalScore: 50, best: 25 },
    activity: {
      raidClears: raids,
      storyMissions: 3,
      strikes: 4,
      nightfalls: 2,
      dungeons: 1,
      pveKills: 500,
      precisionKills: 100,
      pvpMatches: 10,
      pvpKills,
      pvpDeaths,
      pvpKd: pvpDeaths ? pvpKills / pvpDeaths : 0,
      trialsMatches: 1,
      ironBannerMatches: 2,
      gambitMatches: 3,
      breakdown: [{ label: "Raids", value: raids, tone: "solar" }],
      weapons: [{ label: "Bow", value: 40 }]
    },
    characters: [{ id: characterId, className: "Titan", light: 2000, minutesPlayed: minutes, lastPlayed: "2026-09-07T12:00:00Z" }],
    linkedProfiles: [],
    recentActivities: [],
    exotics: { status: "ready", acquired: 2, total: 4 },
    warnings: [],
    updatedAt: "2026-09-07T12:05:00Z",
    storage: { enabled: true }
  };
}

test("profile keys and platform options preserve linked account identity", () => {
  const steam = profile({ type: 3, id: "100", platform: "Steam", characterId: "a", minutes: 60, raids: 1, pvpKills: 4, pvpDeaths: 2 });
  const epic = profile({ type: 6, id: "200", platform: "Epic", characterId: "b", minutes: 120, raids: 2, pvpKills: 6, pvpDeaths: 3 });
  assert.equal(profileKey(steam), "3:100");
  assert.deepEqual(platformOptions([steam, epic]).map((option) => option.key), ["6:200", "3:100"]);
});

test("overall view sums distinct profiles and derives combined PvP K/D", () => {
  const steam = profile({ type: 3, id: "100", platform: "Steam", characterId: "a", minutes: 60, raids: 4, pvpKills: 20, pvpDeaths: 10 });
  const epic = profile({ type: 6, id: "200", platform: "Epic", characterId: "b", minutes: 120, raids: 6, pvpKills: 15, pvpDeaths: 10 });
  const overall = aggregateProfiles([steam, epic]);
  assert.equal(overall.scope.type, "overall");
  assert.equal(overall.scope.profileCount, 2);
  assert.equal(overall.characters.length, 2);
  assert.equal(overall.totals.timePlayedMinutes, 180);
  assert.equal(overall.activity.raidClears, 10);
  assert.equal(overall.activity.pvpKd, 1.75);
  assert.deepEqual(overall.activity.weapons[0], { label: "Bow", value: 80, tone: undefined });
});

test("cross-save profiles with the same character set are not double counted", () => {
  const steam = profile({ type: 3, id: "100", platform: "Steam", characterId: "same", minutes: 60, raids: 4, pvpKills: 20, pvpDeaths: 10 });
  const xbox = profile({ type: 1, id: "300", platform: "Xbox", characterId: "same", minutes: 60, raids: 4, pvpKills: 20, pvpDeaths: 10 });
  assert.equal(deduplicateCrossSaveProfiles([steam, xbox]).length, 1);
  const overall = aggregateProfiles([steam, xbox]);
  assert.equal(overall.scope.profileCount, 1);
  assert.equal(overall.linkedProfiles.length, 2);
  assert.equal(overall.activity.raidClears, 4);
  assert.equal(overall.totals.timePlayedMinutes, 60);
});

test("cross-save memberships remain selectable when their direct profile is unavailable", () => {
  const playstation = profile({
    type: 2,
    id: "200",
    platform: "PlayStation",
    characterId: "active",
    minutes: 180,
    raids: 8,
    pvpKills: 12,
    pvpDeaths: 6
  });
  const resolved = resolveCrossSaveProfiles([playstation], [{
    membershipType: 3,
    membershipTypeName: "Steam",
    membershipId: "300",
    displayName: "Guardian#1234",
    crossSaveOverride: 2
  }]);

  assert.equal(resolved.length, 2);
  const steam = resolved.find((item) => item.account.membershipType === 3);
  assert.equal(steam.account.membershipTypeName, "Steam");
  assert.equal(steam.account.dataMembershipTypeName, "PlayStation");
  assert.equal(steam.account.isCrossSaveProjection, true);
  assert.equal(steam.activity.raidClears, 8);
  assert.equal(aggregateProfiles(resolved).activity.raidClears, 8);
});
