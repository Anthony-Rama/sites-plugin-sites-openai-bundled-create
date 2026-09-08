import assert from "node:assert/strict";
import test from "node:test";
import {
  default as worker,
  enforceRateLimit,
  findActivityInRange,
  findOldestRecordedActivity,
  normalizeHistoricalStats,
  parseBungieName,
  summarizeActivity,
  summarizeSearchMemberships
} from "../src/worker.mjs";
import {
  aggregateProfiles,
  buildCollectionCards,
  buildCollectionOverview,
  buildJourneyEvents,
  buildRankedActivityRows,
  deduplicateCrossSaveProfiles,
  deriveCareerMilestones,
  platformOptions,
  profileKey,
  resolveCrossSaveProfiles
} from "../public/assets/app.js";

test("responses include correlation and timing headers", async () => {
  const response = await worker.fetch(new Request("https://example.test/"), {}, {});
  assert.match(response.headers.get("x-request-id"), /^[0-9a-f-]{36}$/);
  assert.match(response.headers.get("server-timing"), /^app;dur=\d+$/);
});

test("public crawler routes advertise the canonical site URL", async () => {
  const robots = await worker.fetch(new Request("https://example.test/robots.txt"), {}, {});
  const sitemap = await worker.fetch(new Request("https://example.test/sitemap.xml"), {}, {});
  const homepage = await worker.fetch(new Request("https://example.test/"), {}, {});

  assert.equal(robots.status, 200);
  assert.match(robots.headers.get("content-type"), /^text\/plain/);
  assert.match(await robots.text(), /Sitemap: https:\/\/example\.test\/sitemap\.xml/);
  assert.equal(sitemap.status, 200);
  assert.match(sitemap.headers.get("content-type"), /^application\/xml/);
  assert.match(await sitemap.text(), /<loc>https:\/\/example\.test\/<\/loc>/);
  const html = await homepage.text();
  assert.match(html, /<meta name="robots" content="index, follow, max-image-preview:large">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/example\.test\/">/);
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

test("journey requests consume a weighted rate-limit budget", () => {
  const request = new Request("https://example.test/api/journey", {
    headers: { "cf-connecting-ip": "203.0.113.51" }
  });
  for (let index = 0; index < 6; index += 1) {
    assert.doesNotThrow(() => enforceRateLimit(request, 2_000, 5));
  }
  assert.throws(() => enforceRateLimit(request, 2_000, 5), (error) => error.status === 429);
});

test("oldest activity lookup finds the final populated history page", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const page = Number(new URL(url).searchParams.get("page"));
    const activities = page <= 3 ? [{
      period: `202${3 - page}-01-01T00:00:00Z`,
      activityDetails: { mode: 2 }
    }] : [];
    return new Response(JSON.stringify({ ErrorCode: 1, Response: { activities } }), {
      headers: { "content-type": "application/json" }
    });
  };
  try {
    const result = await findOldestRecordedActivity(
      { BUNGIE_API_KEY: "test" },
      1,
      "4611686018431808745",
      "2305843009260719293",
      { classType: 1 }
    );
    assert.equal(result.period, "2020-01-01T00:00:00Z");
    assert.equal(result.className, "Hunter");
    assert.equal(result.mode, "Story");
    assert.equal(result.truncated, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("activity range lookup finds evidence inside an era and rejects gaps", async () => {
  const pages = [
    [{ period: "2024-07-10T12:00:00Z" }, { period: "2024-06-10T12:00:00Z" }],
    [{ period: "2023-11-15T12:00:00Z" }, { period: "2023-03-03T12:00:00Z" }],
    [{ period: "2022-01-10T12:00:00Z" }]
  ];
  const loadPage = async (page) => pages[page] || [];

  const played = await findActivityInRange(
    loadPage,
    pages.length - 1,
    Date.parse("2023-02-28T00:00:00Z"),
    Date.parse("2024-06-04T00:00:00Z")
  );
  const absent = await findActivityInRange(
    loadPage,
    pages.length - 1,
    Date.parse("2022-02-22T00:00:00Z"),
    Date.parse("2023-02-28T00:00:00Z")
  );

  assert.equal(played.period, "2023-11-15T12:00:00Z");
  assert.equal(absent, null);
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
  assert.deepEqual(activity.breakdown.find((item) => item.label === "Raids"), {
    label: "Raids",
    value: 18,
    unit: "clears",
    tone: "solar"
  });
  assert.equal(activity.breakdown.find((item) => item.label === "Crucible").unit, "matches");
  assert.deepEqual(activity.weapons[0], { label: "Bow", value: 80 });
});

test("journey timeline combines verified endpoints with every release era", () => {
  const guardian = profile({
    type: 1,
    id: "100",
    platform: "Xbox",
    characterId: "a",
    minutes: 60,
    raids: 55,
    pvpKills: 4,
    pvpDeaths: 2
  });
  guardian.activity.pveKills = 125_000;
  guardian.activity.pvpMatches = 1_200;
  guardian.activity.dungeons = 28;
  guardian.totals.triumphScore = 12_000;
  guardian.exotics = { status: "ready", acquired: 125, total: 200 };
  const events = buildJourneyEvents(guardian, {
    start: { period: "2019-02-10T12:00:00Z", name: "First mission", className: "Titan", mode: "Story" },
    latest: { period: "2026-08-12T12:00:00Z" },
    eras: [
      { date: "2019-10-01", played: true, samplePeriod: "2020-02-01T12:00:00Z" },
      { date: "2024-06-04", played: false, samplePeriod: null }
    ]
  });

  assert.equal(events.filter((event) => !event.verified).length, 14);
  assert.equal(events[0].title, "Destiny 2");
  assert.equal(events.find((event) => event.title === "Curse of Osiris").relation, "before");
  assert.equal(events.find((event) => event.title === "The Final Shape").relation, "active");
  assert.equal(events.find((event) => event.title === "Shadowkeep").participation, "played");
  assert.equal(events.find((event) => event.title === "The Final Shape").participation, "not-found");
  assert.deepEqual(deriveCareerMilestones(guardian).map((item) => item.title), [
    "55 raid clears",
    "28 dungeon clears",
    "125,000 PvE kills",
    "1,200 matches",
    "12,000 Triumph score",
    "125 Exotics acquired"
  ]);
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
      breakdown: [{ label: "Raids", value: raids, unit: "clears", tone: "solar" }],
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
  assert.equal(overall.totals.timePlayedLabel, "3 hours");
  assert.equal(overall.activity.raidClears, 10);
  assert.equal(overall.activity.pvpKd, 1.75);
  assert.deepEqual(overall.activity.weapons[0], { label: "Bow", value: 80, tone: undefined });
});

test("large playtime totals use full hours instead of compact notation", () => {
  const guardian = profile({ type: 1, id: "100", platform: "Xbox", characterId: "a", minutes: 84_685, raids: 4, pvpKills: 20, pvpDeaths: 10 });
  assert.equal(aggregateProfiles([guardian]).totals.timePlayedLabel, "1,411 hours");
});

test("collection cards expose exact, user-facing totals", () => {
  const guardian = profile({ type: 3, id: "100", platform: "Steam", characterId: "a", minutes: 60, raids: 4, pvpKills: 20, pvpDeaths: 10 });
  const cards = buildCollectionCards(guardian);

  assert.deepEqual(cards.map((card) => [card.label, card.display, card.detail]), [
    ["Exotic items acquired", "2", "of 4 visible Exotic collection entries"],
    ["Triumph records completed", "6", "of 10 visible Triumph records"],
    ["Triumph score", "100", "All-time score for this scope"],
    ["Commendation score", "50", "Current score for this scope"]
  ]);
});

test("collection overview tracks acquired items without duplicating Exotics", () => {
  const guardian = profile({ type: 3, id: "100", platform: "Steam", characterId: "a", minutes: 60, raids: 4, pvpKills: 20, pvpDeaths: 10 });

  assert.deepEqual(buildCollectionOverview(guardian), {
    display: "20",
    detail: "of 40 visible collection items",
    percent: 50
  });
  assert.equal(buildCollectionCards(guardian).filter((card) => card.label === "Exotic items acquired").length, 1);
});

test("collection card denominators identify combined profile scope", () => {
  const steam = profile({ type: 3, id: "100", platform: "Steam", characterId: "a", minutes: 60, raids: 4, pvpKills: 20, pvpDeaths: 10 });
  const epic = profile({ type: 6, id: "200", platform: "Epic", characterId: "b", minutes: 120, raids: 6, pvpKills: 15, pvpDeaths: 10 });
  const overall = aggregateProfiles([steam, epic]);

  assert.equal(
    buildCollectionCards(overall)[0].detail,
    "of 8 visible Exotic collection entries across 2 profiles"
  );
});

test("activity matrix ranks by count and gives zero values no progress bar", () => {
  const rows = buildRankedActivityRows([
    { label: "Dungeons", value: 37, unit: "clears" },
    { label: "Nightfalls", value: 15, unit: "clears" },
    { label: "Raids", value: 12, unit: "clears" },
    { label: "Trials", value: 0, unit: "matches" },
    { label: "Strikes", value: 1_174, unit: "clears" }
  ]);

  assert.deepEqual(rows.map((row) => [row.rank, row.label, row.progress]), [
    [1, "Strikes", 100],
    [2, "Dungeons", 3],
    [3, "Nightfalls", 1],
    [4, "Raids", 1],
    [5, "Trials", null]
  ]);
  assert.ok(rows[1].progress > rows[2].progress);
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
  assert.equal(steam.account.dataMembershipId, "200");
  assert.equal(steam.account.isCrossSaveProjection, true);
  assert.equal(steam.activity.raidClears, 8);
  assert.equal(aggregateProfiles(resolved).activity.raidClears, 8);
});
