import {
  getProfileHistory,
  recordAuditEvent,
  saveProfileSnapshot
} from "./data/snapshot-repository.mjs";

const API_ROOT = "https://www.bungie.net/Platform";
const BUNGIE_ORIGIN = "https://www.bungie.net";
const PROFILE_COMPONENTS = "100,103,104,200,202,204,205,300,304,800,900,1100,1300,1400";
const HISTORY_MODES = "2,3,4,5,7,16,18";
const EXTRA_HISTORY_MODES = ["14", "19", "63", "82"];
const CACHE_TTL_MS = 45_000;
const JOURNEY_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MANIFEST_TTL_MS = 12 * 60 * 60 * 1000;
const JOURNEY_PAGE_SIZE = 250;
const JOURNEY_MAX_PAGE = 255;
const SEARCH_LIMIT = 10;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_REQUESTS = 30;

const classNames = new Map([[0, "Titan"], [1, "Hunter"], [2, "Warlock"], [3, "Unknown"]]);
const raceNames = new Map([[0, "Human"], [1, "Awoken"], [2, "Exo"], [3, "Unknown"]]);
const genderNames = new Map([[0, "Male"], [1, "Female"], [2, "Unknown"]]);
const membershipNames = new Map([
  [-1, "All"],
  [1, "Xbox"],
  [2, "PlayStation"],
  [3, "Steam"],
  [5, "Stadia"],
  [6, "Epic"],
  [10, "Demon"],
  [254, "Bungie"]
]);
const damageTypeNames = new Map([[1, "Kinetic"], [2, "Arc"], [3, "Solar"], [4, "Void"], [6, "Stasis"], [7, "Strand"]]);
const activityModeNames = new Map([
  [2, "Story"],
  [3, "Strike"],
  [4, "Raid"],
  [5, "Crucible"],
  [6, "Patrol"],
  [7, "PvE"],
  [14, "Trials"],
  [16, "Nightfall"],
  [18, "Strikes"],
  [19, "Iron Banner"],
  [63, "Gambit"],
  [82, "Dungeon"]
]);
const slotOrder = [
  "Subclass",
  "Kinetic Weapons",
  "Energy Weapons",
  "Power Weapons",
  "Helmet",
  "Gauntlets",
  "Chest Armor",
  "Leg Armor",
  "Class Armor",
  "Ghost",
  "Vehicle",
  "Ships",
  "Emblems",
  "Finishers"
];
const RELEASE_ERA_DATES = [
  "2017-09-06",
  "2017-12-05",
  "2018-05-08",
  "2018-09-04",
  "2019-10-01",
  "2020-11-10",
  "2022-02-22",
  "2023-02-28",
  "2024-06-04",
  "2025-07-15",
  "2025-09-09",
  "2025-12-02",
  "2026-03-03",
  "2026-06-09"
];

const jsonCache = new Map();
const manifestEntityCache = new Map();
const requestBuckets = new Map();
let exoticNodeCache = null;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const startedAt = Date.now();
    const requestId = crypto.randomUUID();
    const respond = (response) => operationalResponse(response, requestId, startedAt);
    try {
      if (request.method === "GET" && url.pathname === "/robots.txt") {
        return respond(crawlerResponse(renderRobots(url.origin), "text/plain; charset=utf-8"));
      }
      if (request.method === "GET" && url.pathname === "/sitemap.xml") {
        return respond(crawlerResponse(renderSitemap(url.origin), "application/xml; charset=utf-8"));
      }
      if (request.method === "GET" && url.pathname === "/") {
        return respond(htmlResponse(renderIndex(url.origin)));
      }
      if (request.method === "POST" && url.pathname === "/api/search") {
        enforceRateLimit(request);
        return respond(await handleSearch(request, env));
      }
      if (request.method === "POST" && url.pathname === "/api/stats") {
        enforceRateLimit(request);
        return respond(await handleStats(request, env, requestId, startedAt));
      }
      if (request.method === "POST" && url.pathname === "/api/journey") {
        enforceRateLimit(request, Date.now(), 5);
        return respond(await handleJourney(request, env));
      }
      if (request.method === "GET" && url.pathname === "/api/history") {
        return respond(await handleHistory(request, env));
      }
      return respond(notFound());
    } catch (error) {
      return respond(jsonResponse({
        error: error.publicMessage || "The request could not be completed.",
        code: error.code || "internal_error"
      }, error.status || 500));
    }
  }
};

async function handleSearch(request, env) {
  ensureConfigured(env);
  const body = await readJson(request);
  const parsed = parseBungieName(body.bungieName);
  const membershipType = parseMembershipType(body.membershipType, true);
  const cacheKey = `search:${membershipType}:${parsed.displayName.toLowerCase()}#${parsed.displayNameCode}`;
  const result = await cached(cacheKey, () => bungieFetch(env, `/Destiny2/SearchDestinyPlayerByBungieName/${membershipType}/`, {
    method: "POST",
    body: JSON.stringify({
      displayName: parsed.displayName,
      displayNameCode: parsed.displayNameCode
    })
  }));

  const memberships = summarizeSearchMemberships(result.Response);

  return jsonResponse({ memberships });
}

function summarizeSearchMemberships(response) {
  return (response || []).slice(0, SEARCH_LIMIT).map((entry) => ({
    membershipType: Number(entry.membershipType),
    membershipTypeName: membershipNames.get(Number(entry.membershipType)) || "Destiny",
    membershipId: String(entry.membershipId || entry.destinyMembershipId || ""),
    displayName: formatDisplayName(entry),
    iconPath: absoluteBungiePath(entry.iconPath),
    isPublic: entry.isPublic !== false,
    crossSaveOverride: Number(entry.crossSaveOverride || 0),
    applicableMembershipTypes: Array.isArray(entry.applicableMembershipTypes)
      ? entry.applicableMembershipTypes.map(Number).filter(Number.isFinite)
      : []
  })).filter((entry) => entry.membershipId && Number.isFinite(entry.membershipType));
}

async function handleStats(request, env, requestId, startedAt) {
  ensureConfigured(env);
  const body = await readJson(request);
  const membershipType = parseMembershipType(body.membershipType, false);
  const membershipId = parseMembershipId(body.membershipId);
  const cacheKey = `stats:v3:${membershipType}:${membershipId}`;
  const subjectKey = `${membershipType}:${membershipId}`;

  try {
    const summary = await cached(cacheKey, async () => {
    const [profileResult, historyResult, linkedResult, clanResult] = await Promise.allSettled([
      bungieFetch(env, `/Destiny2/${membershipType}/Profile/${membershipId}/?components=${PROFILE_COMPONENTS}`),
      loadHistoricalStats(env, membershipType, membershipId),
      bungieFetch(env, `/Destiny2/${membershipType}/Profile/${membershipId}/LinkedProfiles/?getAllMemberships=true`),
      bungieFetch(env, `/GroupV2/User/${membershipType}/${membershipId}/0/1/`)
    ]);

    if (profileResult.status !== "fulfilled") {
      throw profileResult.reason;
    }

    const profile = profileResult.value.Response;
    const history = historyResult.status === "fulfilled" ? historyResult.value : null;
    const warnings = [];
    if (historyResult.status !== "fulfilled") {
      warnings.push("Historical activity stats were not available for this profile.");
    }

    const normalized = normalizeProfile(profile, history, { membershipType, membershipId });
    normalized.warnings = warnings;
    normalized.linkedProfiles = linkedResult.status === "fulfilled" ? summarizeLinkedProfiles(linkedResult.value.Response) : [];
    normalized.clan = clanResult.status === "fulfilled" ? summarizeClan(clanResult.value.Response) : null;

    if (linkedResult.status !== "fulfilled") {
      normalized.warnings.push("Linked platform profiles were not available.");
    }
    if (clanResult.status !== "fulfilled") {
      normalized.warnings.push("Clan membership lookup was not available.");
    }

    const [equipmentResult, recentResult, exoticResult] = await Promise.allSettled([
      summarizeEquipment(env, profile, normalized.characters),
      summarizeRecentActivities(env, membershipType, membershipId, normalized.characters),
      summarizeExotics(env, profile)
    ]);

    if (equipmentResult.status === "fulfilled") {
      const equipmentByCharacter = equipmentResult.value;
      normalized.characters = normalized.characters.map((character) => ({
        ...character,
        equipment: equipmentByCharacter[character.id] || []
      }));
    } else {
      normalized.characters = normalized.characters.map((character) => ({ ...character, equipment: [] }));
      normalized.warnings.push("Equipped item names were not available from the manifest.");
    }

    normalized.recentActivities = recentResult.status === "fulfilled" ? recentResult.value : [];
    if (recentResult.status !== "fulfilled") {
      normalized.warnings.push("Recent activity history was not available.");
    }

    normalized.exotics = exoticResult.status === "fulfilled" ? exoticResult.value : {
      status: "unavailable",
      acquired: null,
      total: null,
      label: "Unavailable",
      detail: "Exotic collection lookup was not available from the manifest."
    };
    if (exoticResult.status !== "fulfilled") {
      normalized.warnings.push("Exotic collection lookup was skipped because manifest data was unavailable.");
    }

    return normalized;
    });

    const persistence = await persistSummary(env.DB, summary);
    summary.history = persistence.history;
    summary.storage = {
      enabled: Boolean(env.DB),
      persisted: persistence.persisted,
      reason: persistence.reason
    };

    await safeAudit(env.DB, {
      requestId,
      eventType: "guardian_profile_read",
      subjectKey,
      outcome: "success",
      durationMs: Date.now() - startedAt,
      metadata: {
        persisted: persistence.persisted,
        status: 200,
        resultCount: summary.characters.length
      }
    });

    return jsonResponse(summary, 200, { "x-request-id": requestId });
  } catch (error) {
    await safeAudit(env.DB, {
      requestId,
      eventType: "guardian_profile_read",
      subjectKey,
      outcome: "failure",
      durationMs: Date.now() - startedAt,
      metadata: {
        status: error.status || 500,
        errorCode: error.code || "internal_error"
      }
    });
    throw error;
  }
}

async function handleHistory(request, env) {
  const url = new URL(request.url);
  const membershipType = parseMembershipType(url.searchParams.get("membershipType"), false);
  const membershipId = parseMembershipId(url.searchParams.get("membershipId"));
  const history = await getProfileHistory(env.DB, membershipType, membershipId, 20);
  return jsonResponse({ history, storageEnabled: Boolean(env.DB) });
}

async function handleJourney(request, env) {
  ensureConfigured(env);
  const body = await readJson(request);
  const membershipType = parseMembershipType(body.membershipType, false);
  const membershipId = parseMembershipId(body.membershipId);
  const requestedCharacters = parseJourneyCharacters(body.characters);
  const characterKey = requestedCharacters.map((character) => character.id).sort().join(",");
  const cacheKey = `journey:v3:${membershipType}:${membershipId}:${characterKey}`;
  const journey = await cached(cacheKey, async () => {
    const readers = requestedCharacters.map((character) => ({
      characterId: character.id,
      character,
      pages: new Map(),
      journey: null
    }));
    const initialScans = await Promise.allSettled(readers.map((reader) => (
      inspectCharacterActivityHistory(
        env,
        membershipType,
        membershipId,
        reader.characterId,
        reader.character,
        [],
        reader.pages
      )
    )));
    for (let index = 0; index < readers.length; index += 1) {
      const scan = initialScans[index];
      if (scan.status === "fulfilled") readers[index].journey = scan.value;
    }

    readers.sort((left, right) => (
      Date.parse(left.journey?.start?.period || "") - Date.parse(right.journey?.start?.period || "")
      || (left.journey?.lastPage ?? Number.MAX_SAFE_INTEGER) - (right.journey?.lastPage ?? Number.MAX_SAFE_INTEGER)
    ));
    let missingDates = [...RELEASE_ERA_DATES];
    for (const reader of readers) {
      if (!missingDates.length) break;
      if (!reader.journey) continue;
      const coverage = await inspectCharacterActivityHistory(
        env,
        membershipType,
        membershipId,
        reader.characterId,
        reader.character,
        missingDates,
        reader.pages
      ).catch(() => null);
      if (!coverage) continue;
      reader.journey = { ...reader.journey, eras: coverage.eras };
      const newlyCovered = new Set(coverage.eras.filter((era) => era.played).map((era) => era.date));
      missingDates = missingDates.filter((date) => !newlyCovered.has(date));
    }
    const characterJourneys = readers.map((reader) => reader.journey).filter(Boolean);

    const rawStarts = characterJourneys
      .map((entry) => entry.start)
      .filter(Boolean)
      .sort((a, b) => Date.parse(a.period) - Date.parse(b.period));
    const characterStarts = rawStarts.map(sanitizeActivityStart);
    const eras = RELEASE_ERA_DATES.map((date) => {
      const samples = characterJourneys
        .flatMap((entry) => entry.eras || [])
        .filter((era) => era.date === date && era.played && era.samplePeriod)
        .sort((a, b) => Date.parse(a.samplePeriod) - Date.parse(b.samplePeriod));
      return {
        date,
        played: samples.length > 0,
        samplePeriod: samples[0]?.samplePeriod || null
      };
    });
    const latestPeriod = characterJourneys
      .map((entry) => entry.newestPeriod)
      .filter(Boolean)
      .sort()
      .at(-1) || null;

    return {
      start: characterStarts[0] || null,
      latest: latestPeriod ? { period: latestPeriod, label: "Latest recorded activity" } : null,
      characterStarts,
      eras,
      coverage: "retained_characters",
      note: "Played eras are verified from retained character activity. Deleted-character history and most achievement completion dates are not exposed."
    };
  }, JOURNEY_CACHE_TTL_MS);

  return jsonResponse({ journey });
}

async function findOldestRecordedActivity(env, membershipType, membershipId, characterId, character) {
  const journey = await inspectCharacterActivityHistory(
    env,
    membershipType,
    membershipId,
    characterId,
    character,
    []
  );
  return journey?.start ? sanitizeActivityStart(journey.start) : null;
}

async function inspectCharacterActivityHistory(
  env,
  membershipType,
  membershipId,
  characterId,
  character,
  eraDates,
  pages = new Map()
) {
  const loadPage = async (page) => {
    if (!pages.has(page)) {
      pages.set(page, bungieFetch(
        env,
        `/Destiny2/${membershipType}/Account/${membershipId}/Character/${characterId}/Stats/Activities/?count=${JOURNEY_PAGE_SIZE}&page=${page}`
      ).then((result) => Array.isArray(result.Response?.activities) ? result.Response.activities : []));
    }
    return pages.get(page);
  };

  const newestPage = await loadPage(0);
  if (!newestPage.length) return null;

  let lastPage = 0;
  let truncated = false;
  const upperPage = await loadPage(JOURNEY_MAX_PAGE);
  if (upperPage.length) {
    lastPage = JOURNEY_MAX_PAGE;
    truncated = true;
  } else {
    let low = 0;
    let high = JOURNEY_MAX_PAGE;
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      if ((await loadPage(middle)).length) {
        low = middle;
      } else {
        high = middle;
      }
    }
    lastPage = low;
  }

  const oldest = (await loadPage(lastPage)).at(-1);
  if (!oldest?.period) return null;
  const newestTime = Date.parse(newestPage[0]?.period || "");
  const oldestTime = Date.parse(oldest.period);
  const details = oldest.activityDetails || {};

  const start = {
    period: oldest.period,
    name: "Earliest recorded deployment",
    mode: activityModeNames.get(Number(details.mode)) || "Activity",
    characterId: String(characterId),
    className: character?.className || classNames.get(Number(character?.classType)) || "Unknown",
    truncated
  };
  const newestPeriod = newestPage[0]?.period || null;
  if (!eraDates.length) return { start, eras: [], lastPage, newestPeriod };

  const eras = await Promise.all(eraDates.map(async (date) => {
    const index = RELEASE_ERA_DATES.indexOf(date);
    const startTime = Date.parse(`${date}T00:00:00Z`);
    const endTime = index + 1 < RELEASE_ERA_DATES.length
      ? Date.parse(`${RELEASE_ERA_DATES[index + 1]}T00:00:00Z`)
      : Number.POSITIVE_INFINITY;
    if (startTime > newestTime || endTime <= oldestTime) {
      return { date, played: false, samplePeriod: null };
    }
    const sample = await findActivityInRange(
      loadPage,
      lastPage,
      startTime,
      endTime
    );
    return { date, played: Boolean(sample), samplePeriod: sample?.period || null };
  }));

  return { start, eras, lastPage, newestPeriod };
}

function sanitizeActivityStart(start) {
  return { ...start };
}

async function findActivityInRange(loadPage, lastPage, startTime, endTime) {
  let low = 0;
  let high = lastPage;
  let candidatePage = null;

  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const page = await loadPage(middle);
    const oldestTime = Date.parse(page.at(-1)?.period || "");
    if (!Number.isFinite(oldestTime)) {
      high = middle - 1;
    } else if (oldestTime < endTime) {
      candidatePage = middle;
      high = middle - 1;
    } else {
      low = middle + 1;
    }
  }

  if (candidatePage === null) return null;
  return (await loadPage(candidatePage)).find((activity) => {
    const period = Date.parse(activity?.period || "");
    return Number.isFinite(period) && period >= startTime && period < endTime;
  }) || null;
}

async function persistSummary(db, summary) {
  if (!db) {
    return { persisted: false, reason: "database_unavailable", history: [] };
  }
  try {
    const result = await saveProfileSnapshot(db, summary);
    const history = await getProfileHistory(
      db,
      summary.account.membershipType,
      summary.account.membershipId,
      20
    );
    return { ...result, history };
  } catch {
    summary.warnings.push("Progress history is temporarily unavailable.");
    return { persisted: false, reason: "database_error", history: [] };
  }
}

async function safeAudit(db, event) {
  try {
    await recordAuditEvent(db, event);
  } catch {
    // Observability must never turn a successful profile read into a failure.
  }
}

function normalizeProfile(profile, history, account) {
  const characterData = profile?.characters?.data || {};
  const characterProgressions = profile?.characterProgressions?.data || {};
  const characterActivities = profile?.characterActivities?.data || {};
  const characters = Object.entries(characterData)
    .map(([id, character]) => {
      const progression = characterProgressions[id] || {};
      const activity = characterActivities[id] || {};
      return {
        id,
        className: classNames.get(Number(character.classType)) || "Unknown",
        raceName: raceNames.get(Number(character.raceType)) || "Unknown",
        genderName: genderNames.get(Number(character.genderType)) || "Unknown",
        light: asNumber(character.light),
        level: asNumber(character.baseCharacterLevel),
        minutesPlayed: asNumber(character.minutesPlayedTotal),
        sessionMinutes: asNumber(character.minutesPlayedThisSession),
        lastPlayed: character.dateLastPlayed || null,
        emblemPath: absoluteBungiePath(character.emblemPath),
        emblemBackgroundPath: absoluteBungiePath(character.emblemBackgroundPath),
        emblemColor: normalizeColor(character.emblemColor),
        titleRecordHash: character.titleRecordHash ? String(character.titleRecordHash) : null,
        artifactPowerBonus: asNumber(progression.seasonalArtifact?.powerBonus),
        currentActivityHash: activity.currentActivityHash ? String(activity.currentActivityHash) : null,
        currentActivityModeHash: asNumber(activity.currentActivityModeHash),
        dateActivityStarted: activity.dateActivityStarted || null,
        availableActivityCount: Array.isArray(activity.availableActivities) ? activity.availableActivities.length : 0,
        equipment: []
      };
    })
    .sort((a, b) => new Date(b.lastPlayed || 0) - new Date(a.lastPlayed || 0));

  const totalMinutes = characters.reduce((sum, character) => sum + character.minutesPlayed, 0);
  const records = profile?.profileRecords?.data || {};
  const collections = profile?.profileCollectibles?.data?.collectibles || {};
  const collectionSummary = summarizeCollections(collections);
  const activity = summarizeActivity(history);
  const display = profile?.profile?.data?.userInfo || {};
  const profileData = profile?.profile?.data || {};
  const recordSummary = summarizeRecords(records.records || {});
  const craftableSummary = summarizeCraftables(profile?.profileCraftables?.data?.craftables || {});
  const metricsSummary = summarizeMetrics(profile?.metrics?.data?.metrics || {});
  const commendationSummary = summarizeCommendations(profile?.profileCommendations?.data || {});
  const progressionSummary = summarizeProfileProgression(profile?.profileProgression?.data || {});

  return {
    account: {
      membershipType: account.membershipType,
      membershipTypeName: membershipNames.get(account.membershipType) || "Destiny",
      membershipId: account.membershipId,
      displayName: formatDisplayName(display),
      dateLastPlayed: profileData.dateLastPlayed || characters[0]?.lastPlayed || null,
      versionsOwned: asNumber(profileData.versionsOwned),
      characterCount: characters.length
    },
    totals: {
      timePlayedMinutes: totalMinutes,
      timePlayedLabel: formatMinutes(totalMinutes),
      highestPower: characters.reduce((max, character) => Math.max(max, character.light), 0),
      triumphScore: asNumber(records.score || records.activeScore || records.legacyScore),
      collectionsAcquired: collectionSummary.acquired,
      collectionsVisible: collectionSummary.visible,
      collectionPercent: percent(collectionSummary.acquired, collectionSummary.visible),
      recordsCompleted: recordSummary.completed,
      recordsVisible: recordSummary.visible,
      recordPercent: percent(recordSummary.completed, recordSummary.visible)
    },
    collections: collectionSummary,
    records: recordSummary,
    craftables: craftableSummary,
    metrics: metricsSummary,
    commendations: commendationSummary,
    progression: progressionSummary,
    activity,
    characters,
    linkedProfiles: [],
    clan: null,
    exotics: null,
    recentActivities: [],
    updatedAt: new Date().toISOString()
  };
}

function summarizeActivity(history) {
  const aggregate = normalizeHistoricalStats(history);
  const allPve = pickMode(aggregate, ["allpve", "pve"]);
  const raids = pickMode(aggregate, ["raid"]);
  const story = pickMode(aggregate, ["story"]);
  const strikes = pickMode(aggregate, ["allstrikes", "strike"]);
  const nightfall = pickMode(aggregate, ["nightfall", "heroicnightfall", "scorednightfall"]);
  const pvp = pickMode(aggregate, ["allpvp", "pvp"]);
  const trials = pickMode(aggregate, ["trials"]);
  const ironBanner = pickMode(aggregate, ["ironbanner"]);
  const gambit = pickMode(aggregate, ["gambit"]);
  const dungeon = pickMode(aggregate, ["dungeon"]);

  const raidClears = statNumber(raids, ["activitiesCleared", "activitiesWon"]);
  const storyClears = statNumber(story, ["activitiesCleared", "activitiesWon", "activitiesEntered"]);
  const strikeClears = statNumber(strikes, ["activitiesCleared", "activitiesWon"]);
  const nightfallClears = statNumber(nightfall, ["activitiesCleared", "activitiesWon"]);
  const dungeonClears = statNumber(dungeon, ["activitiesCleared", "activitiesWon"]);
  const pveKills = statNumber(allPve, ["kills"]);
  const pvpMatches = statNumber(pvp, ["activitiesEntered"]);
  const pvpKills = statNumber(pvp, ["kills"]);
  const pvpDeaths = statNumber(pvp, ["deaths"]);
  const pvpKd = pvpDeaths ? pvpKills / pvpDeaths : statNumber(pvp, ["killsDeathsRatio", "killsDeathsAssists"]);
  const trialsMatches = statNumber(trials, ["activitiesEntered"]);
  const ironBannerMatches = statNumber(ironBanner, ["activitiesEntered"]);
  const gambitMatches = statNumber(gambit, ["activitiesEntered"]);
  const precisionKills = statNumber(allPve, ["precisionKills"]);

  return {
    raidClears,
    storyMissions: storyClears,
    strikes: strikeClears,
    nightfalls: nightfallClears,
    dungeons: dungeonClears,
    pveKills,
    precisionKills,
    pvpMatches,
    pvpKills,
    pvpDeaths,
    pvpKd: Number.isFinite(pvpKd) ? Number(pvpKd.toFixed(2)) : 0,
    trialsMatches,
    ironBannerMatches,
    gambitMatches,
    breakdown: [
      { label: "Raids", value: raidClears, unit: "clears", tone: "solar" },
      { label: "Dungeons", value: dungeonClears, unit: "clears", tone: "void" },
      { label: "Story missions", value: storyClears, unit: "completed", tone: "arc" },
      { label: "Strikes", value: strikeClears, unit: "clears", tone: "stasis" },
      { label: "Nightfalls", value: nightfallClears, unit: "clears", tone: "strand" },
      { label: "Crucible", value: pvpMatches, unit: "matches", tone: "crimson" },
      { label: "Gambit", value: gambitMatches, unit: "matches", tone: "gambit" },
      { label: "Trials", value: trialsMatches, unit: "matches", tone: "trials" }
    ],
    weapons: summarizeWeaponStats(allPve)
  };
}

function normalizeHistoricalStats(history) {
  if (!history || typeof history !== "object") {
    return {};
  }
  if (!Array.isArray(history.characters)) {
    return history;
  }
  const aggregate = {};
  for (const character of history.characters) {
    const results = character?.results || {};
    for (const [mode, modeStats] of Object.entries(results)) {
      const allTime = modeStats?.allTime || modeStats?.alltime || modeStats?.AllTime || {};
      aggregate[mode] ||= { allTime: {} };
      for (const [statId, statValue] of Object.entries(allTime)) {
        const existing = aggregate[mode].allTime[statId]?.basic?.value ?? aggregate[mode].allTime[statId]?.value ?? 0;
        const next = statValue?.basic?.value ?? statValue?.value ?? statValue;
        const value = Number(existing) + Number(next || 0);
        aggregate[mode].allTime[statId] = { basic: { value } };
      }
    }
  }
  return aggregate;
}

function summarizeWeaponStats(stats) {
  const weapons = [
    ["Auto Rifle", "weaponKillsAutoRifle"],
    ["Bow", "weaponKillsBow"],
    ["Fusion", "weaponKillsFusionRifle"],
    ["Glaive", "weaponKillsGlaive"],
    ["Grenade Launcher", "weaponKillsGrenadeLauncher"],
    ["Hand Cannon", "weaponKillsHandCannon"],
    ["Pulse Rifle", "weaponKillsPulseRifle"],
    ["Rocket Launcher", "weaponKillsRocketLauncher"],
    ["Scout Rifle", "weaponKillsScoutRifle"],
    ["Shotgun", "weaponKillsShotgun"],
    ["Sidearm", "weaponKillsSideArm"],
    ["Sniper", "weaponKillsSniper"],
    ["Submachine Gun", "weaponKillsSubmachinegun"],
    ["Sword", "weaponKillsSword"]
  ].map(([label, id]) => ({ label, value: statNumber(stats, [id]) }));

  return weapons.filter((weapon) => weapon.value > 0).sort((a, b) => b.value - a.value).slice(0, 8);
}

async function summarizeEquipment(env, profile, characters) {
  const equipmentByCharacter = {};
  const equipmentData = profile?.characterEquipment?.data || {};
  const instances = profile?.itemComponents?.instances?.data || {};
  await Promise.all(characters.map(async (character) => {
    const items = Array.isArray(equipmentData[character.id]?.items) ? equipmentData[character.id].items : [];
    const itemSummaries = await Promise.all(items.slice(0, 18).map(async (item) => {
      try {
        const [itemDef, bucketDef] = await Promise.all([
          getDefinition(env, "DestinyInventoryItemDefinition", item.itemHash),
          getDefinition(env, "DestinyInventoryBucketDefinition", item.bucketHash)
        ]);
        const instance = item.itemInstanceId ? instances[String(item.itemInstanceId)] : null;
        const slot = bucketDef?.displayProperties?.name || itemDef?.itemTypeDisplayName || "Equipment";
        return {
          name: itemDef?.displayProperties?.name || "Unknown Item",
          icon: absoluteBungiePath(itemDef?.displayProperties?.icon),
          type: itemDef?.itemTypeDisplayName || "Item",
          slot,
          tier: itemDef?.inventory?.tierTypeName || "Gear",
          power: asNumber(instance?.primaryStat?.value),
          damageType: damageTypeNames.get(Number(instance?.damageType)) || null,
          isExotic: String(itemDef?.inventory?.tierTypeName || "").toLowerCase() === "exotic",
          sort: slotOrder.indexOf(slot) === -1 ? 99 : slotOrder.indexOf(slot)
        };
      } catch {
        return null;
      }
    }));

    equipmentByCharacter[character.id] = itemSummaries
      .filter(Boolean)
      .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name))
      .slice(0, 12);
  }));
  return equipmentByCharacter;
}

async function summarizeRecentActivities(env, membershipType, membershipId, characters) {
  const character = characters[0];
  if (!character) {
    return [];
  }
  const result = await bungieFetch(env, `/Destiny2/${membershipType}/Account/${membershipId}/Character/${character.id}/Stats/Activities/?count=8&page=0`);
  const activities = result.Response?.activities || [];
  return await Promise.all(activities.slice(0, 8).map(async (activity) => {
    const details = activity.activityDetails || {};
    const referenceHash = details.directorActivityHash || details.referenceId;
    const definition = referenceHash ? await getDefinition(env, "DestinyActivityDefinition", referenceHash).catch(() => null) : null;
    const values = activity.values || {};
    return {
      name: definition?.displayProperties?.name || "Recent Activity",
      description: definition?.displayProperties?.description || "",
      icon: absoluteBungiePath(definition?.displayProperties?.icon),
      mode: activityModeNames.get(Number(details.mode)) || "Activity",
      period: activity.period || null,
      kills: statNumber(values, ["kills"]),
      deaths: statNumber(values, ["deaths"]),
      completed: Boolean(statNumber(values, ["completed"])),
      durationSeconds: statNumber(values, ["activityDurationSeconds", "timePlayedSeconds"])
    };
  }));
}

async function loadHistoricalStats(env, membershipType, membershipId) {
  const modeGroups = [HISTORY_MODES, ...EXTRA_HISTORY_MODES];
  const requests = modeGroups.map((modes) => bungieFetch(
    env,
    `/Destiny2/${membershipType}/Account/${membershipId}/Character/0/Stats/?periodType=AllTime&groups=General&modes=${modes}`
  ));
  const results = await Promise.allSettled(requests);
  const merged = {};
  let fulfilled = 0;
  let firstError = null;

  for (const result of results) {
    if (result.status === "fulfilled") {
      mergeHistoricalStats(merged, result.value.Response || {});
      fulfilled += 1;
    } else {
      firstError ||= result.reason;
    }
  }

  if (!fulfilled && firstError) {
    throw firstError;
  }
  return merged;
}

function mergeHistoricalStats(target, source) {
  for (const [mode, modeStats] of Object.entries(source || {})) {
    if (!target[mode]) {
      target[mode] = modeStats;
      continue;
    }
    const targetAllTime = target[mode].allTime || {};
    const sourceAllTime = modeStats?.allTime || {};
    target[mode].allTime = { ...targetAllTime, ...sourceAllTime };
  }
  return target;
}

async function summarizeExotics(env, profile) {
  const collectibles = profile?.profileCollectibles?.data?.collectibles || {};
  const rootHash = profile?.profileCollectibles?.data?.collectionCategoriesRootNodeHash;
  if (!rootHash) {
    return {
      status: "unavailable",
      acquired: null,
      total: null,
      label: "Unavailable",
      detail: "Collection categories were not visible for this profile."
    };
  }

  const hashes = await getExoticCollectibleHashes(env, rootHash);
  if (!hashes.size) {
    return {
      status: "unavailable",
      acquired: null,
      total: null,
      label: "Unavailable",
      detail: "No exotic collection nodes were found in the current manifest."
    };
  }

  let acquired = 0;
  let visible = 0;
  for (const hash of hashes) {
    const state = Number(collectibles[String(hash)]?.state ?? 1);
    if ((state & 4) !== 0) {
      continue;
    }
    visible += 1;
    if ((state & 1) === 0) {
      acquired += 1;
    }
  }

  return {
    status: "ready",
    acquired,
    total: visible,
    percent: percent(acquired, visible),
    label: visible ? `${acquired}/${visible}` : "0/0",
    detail: "Public collection state"
  };
}

async function getExoticCollectibleHashes(env, rootHash) {
  const now = Date.now();
  if (exoticNodeCache && exoticNodeCache.rootHash === String(rootHash) && now - exoticNodeCache.createdAt < MANIFEST_TTL_MS) {
    return exoticNodeCache.hashes;
  }

  const manifest = await bungieFetch(env, "/Destiny2/Manifest/");
  const locale = getManifestLocale(env);
  const paths = manifest.Response?.jsonWorldComponentContentPaths || {};
  const selectedPaths = paths[locale] || paths.en || Object.values(paths)[0] || {};
  const nodePath = selectedPaths.DestinyPresentationNodeDefinition;
  if (!nodePath) {
    return new Set();
  }

  const nodes = await fetchJsonUrl(`${BUNGIE_ORIGIN}${nodePath}`, 8_000);
  const hashes = new Set();
  const stack = [{ hash: String(rootHash), exoticBranch: false }];
  const visited = new Set();

  while (stack.length) {
    const current = stack.pop();
    if (!current || visited.has(current.hash)) {
      continue;
    }
    visited.add(current.hash);
    const node = nodes[current.hash];
    if (!node) {
      continue;
    }
    const name = String(node.displayProperties?.name || "").toLowerCase();
    const isExoticBranch = current.exoticBranch || name.includes("exotic");
    const childCollectibles = node.children?.collectibles || [];
    if (isExoticBranch) {
      for (const child of childCollectibles) {
        if (child.collectibleHash) {
          hashes.add(String(child.collectibleHash));
        }
      }
    }
    for (const child of node.children?.presentationNodes || []) {
      if (child.presentationNodeHash) {
        stack.push({ hash: String(child.presentationNodeHash), exoticBranch: isExoticBranch });
      }
    }
  }

  exoticNodeCache = { rootHash: String(rootHash), createdAt: now, hashes };
  return hashes;
}

function summarizeLinkedProfiles(response) {
  const profiles = response?.profiles || response?.destinyMemberships || [];
  const primaryMembershipId = String(response?.primaryMembershipId || "");
  return profiles.map((profile) => ({
    membershipType: Number(profile.membershipType),
    membershipTypeName: membershipNames.get(Number(profile.membershipType)) || "Destiny",
    membershipId: String(profile.membershipId || profile.destinyMembershipId || ""),
    displayName: formatDisplayName(profile),
    iconPath: absoluteBungiePath(profile.iconPath),
    isPublic: profile.isPublic !== false,
    crossSaveOverride: Number(profile.crossSaveOverride || 0),
    applicableMembershipTypes: Array.isArray(profile.applicableMembershipTypes)
      ? profile.applicableMembershipTypes.map(Number).filter(Number.isFinite)
      : [],
    isCrossSavePrimary: Boolean(primaryMembershipId) && primaryMembershipId === String(profile.membershipId || profile.destinyMembershipId || "")
  })).filter((profile) => profile.membershipId).slice(0, 8);
}

function summarizeClan(response) {
  const membership = response?.results?.[0];
  const group = membership?.group;
  if (!group) {
    return null;
  }
  return {
    id: String(group.groupId || ""),
    name: group.name || "Clan",
    callsign: group.clanInfo?.clanCallsign || "",
    motto: group.motto || "",
    about: group.about || "",
    memberCount: asNumber(group.memberCount),
    creationDate: group.creationDate || null
  };
}

function summarizeCollections(collections) {
  let visible = 0;
  let acquired = 0;
  let hidden = 0;
  let locked = 0;
  for (const collectible of Object.values(collections)) {
    const state = Number(collectible?.state ?? 0);
    if ((state & 4) !== 0) {
      hidden += 1;
      continue;
    }
    visible += 1;
    if ((state & 1) === 0) {
      acquired += 1;
    } else {
      locked += 1;
    }
  }
  return { visible, acquired, locked, hidden, percent: percent(acquired, visible) };
}

function summarizeRecords(records) {
  let visible = 0;
  let completed = 0;
  let redeemed = 0;
  for (const record of Object.values(records)) {
    const state = Number(record?.state ?? 0);
    if ((state & 8) !== 0 || (state & 16) !== 0) {
      continue;
    }
    visible += 1;
    if ((state & 4) === 0) {
      completed += 1;
    }
    if ((state & 1) !== 0) {
      redeemed += 1;
    }
  }
  return { visible, completed, redeemed, percent: percent(completed, visible) };
}

function summarizeCraftables(craftables) {
  let visible = 0;
  let unlocked = 0;
  for (const craftable of Object.values(craftables)) {
    const state = Number(craftable?.state ?? 0);
    if ((state & 4) !== 0) {
      continue;
    }
    visible += 1;
    if ((state & 1) === 0) {
      unlocked += 1;
    }
  }
  return { visible, unlocked, percent: percent(unlocked, visible) };
}

function summarizeMetrics(metrics) {
  const entries = Object.values(metrics);
  return {
    tracked: entries.length,
    visible: entries.filter((metric) => Number(metric?.invisible || 0) === 0).length
  };
}

function summarizeCommendations(data) {
  const scores = Object.values(data?.scoreDetailValues || {});
  return {
    totalScore: asNumber(data?.totalScore),
    best: scores.reduce((max, value) => Math.max(max, asNumber(value)), 0)
  };
}

function summarizeProfileProgression(data) {
  const checklists = data?.checklists || {};
  const checklistValues = Object.values(checklists);
  const completed = checklistValues.filter(Boolean).length;
  return {
    checklists: checklistValues.length,
    completedChecklists: completed
  };
}

function pickMode(history, acceptedKeys) {
  if (!history || typeof history !== "object") {
    return {};
  }
  for (const [key, value] of Object.entries(history)) {
    const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (acceptedKeys.some((candidate) => normalized.includes(candidate))) {
      return value?.allTime || value?.alltime || value?.AllTime || value || {};
    }
  }
  return {};
}

function statNumber(stats, ids) {
  for (const id of ids) {
    const value = stats?.[id]?.basic?.value ?? stats?.[id]?.value ?? stats?.[id];
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return 0;
}

async function getDefinition(env, entityType, hash) {
  if (!hash) {
    return null;
  }
  const key = `${getManifestLocale(env)}:${entityType}:${hash}`;
  const cachedEntry = manifestEntityCache.get(key);
  if (cachedEntry && Date.now() - cachedEntry.createdAt < MANIFEST_TTL_MS) {
    return cachedEntry.value;
  }
  const result = await bungieFetch(env, `/Destiny2/Manifest/${entityType}/${hash}/`);
  const value = result.Response || null;
  manifestEntityCache.set(key, { value, createdAt: Date.now() });
  if (manifestEntityCache.size > 500) {
    manifestEntityCache.delete(manifestEntityCache.keys().next().value);
  }
  return value;
}

async function cached(key, loader, ttlMs = CACHE_TTL_MS) {
  const entry = jsonCache.get(key);
  if (entry && Date.now() - entry.createdAt < ttlMs) {
    return entry.value;
  }
  const value = await loader();
  jsonCache.set(key, { value, createdAt: Date.now() });
  if (jsonCache.size > 80) {
    jsonCache.delete(jsonCache.keys().next().value);
  }
  return value;
}

async function bungieFetch(env, path, init = {}) {
  const apiKey = getApiKey(env);
  const headers = new Headers(init.headers || {});
  headers.set("X-API-Key", apiKey);
  if (init.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const url = path.startsWith("http") ? path : `${API_ROOT}${path}`;
  const data = await fetchJsonUrl(url, 9_000, { ...init, headers });
  if (data.ErrorCode && data.ErrorCode !== 1) {
    const error = new Error(data.Message || data.ErrorStatus || "Bungie API request failed.");
    error.status = data.ErrorCode === 5 ? 404 : 502;
    error.code = data.ErrorStatus || "bungie_api_error";
    error.publicMessage = "The profile service could not complete this request.";
    throw error;
  }
  return data;
}

async function fetchJsonUrl(url, timeoutMs, init = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: init.headers
    });
    if (!response.ok) {
      const error = new Error(`Upstream returned ${response.status}`);
      error.status = response.status >= 500 ? 502 : response.status;
      error.code = "upstream_http_error";
      error.publicMessage = "The profile service returned an unsuccessful response.";
      throw error;
    }
    return await response.json();
  } catch (error) {
    if (error.name === "AbortError") {
      const timeoutError = new Error("Bungie API request timed out.");
      timeoutError.status = 504;
      timeoutError.code = "upstream_timeout";
      timeoutError.publicMessage = "The profile service timed out.";
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function readJson(request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 4096) {
    const error = new Error("Request body is too large.");
    error.status = 413;
    error.code = "body_too_large";
    error.publicMessage = "Request body is too large.";
    throw error;
  }
  try {
    return await request.json();
  } catch {
    const error = new Error("Invalid JSON.");
    error.status = 400;
    error.code = "invalid_json";
    error.publicMessage = "Invalid JSON.";
    throw error;
  }
}

function parseBungieName(value) {
  const raw = String(value || "").trim();
  const match = raw.match(/^(.{1,32})#(\d{1,6})$/);
  if (!match) {
    const error = new Error("Enter a Bungie name in the format Guardian#1234.");
    error.status = 400;
    error.code = "invalid_bungie_name";
    error.publicMessage = "Enter a Bungie name in the format Guardian#1234.";
    throw error;
  }
  return {
    displayName: match[1].trim(),
    displayNameCode: Number.parseInt(match[2], 10)
  };
}

function parseMembershipType(value, allowAll) {
  const parsed = Number.parseInt(String(value), 10);
  const allowed = allowAll ? [-1, 1, 2, 3, 5, 6] : [1, 2, 3, 5, 6, 10];
  if (!allowed.includes(parsed)) {
    const error = new Error("Unsupported membership type.");
    error.status = 400;
    error.code = "invalid_membership_type";
    error.publicMessage = "Unsupported membership type.";
    throw error;
  }
  return parsed;
}

function parseMembershipId(value) {
  const raw = String(value || "").trim();
  if (!/^\d{5,24}$/.test(raw)) {
    const error = new Error("Invalid Destiny membership ID.");
    error.status = 400;
    error.code = "invalid_membership_id";
    error.publicMessage = "Invalid Destiny membership ID.";
    throw error;
  }
  return raw;
}

function parseJourneyCharacters(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 3) {
    const error = new Error("One to three retained characters are required.");
    error.status = 400;
    error.code = "invalid_characters";
    error.publicMessage = "The retained character list is invalid.";
    throw error;
  }
  const allowedClasses = new Set(["Titan", "Hunter", "Warlock", "Unknown"]);
  const seen = new Set();
  return value.map((character) => {
    const id = String(character?.id || "").trim();
    if (!/^\d{5,24}$/.test(id) || seen.has(id)) {
      const error = new Error("Invalid or duplicate character ID.");
      error.status = 400;
      error.code = "invalid_characters";
      error.publicMessage = "The retained character list is invalid.";
      throw error;
    }
    seen.add(id);
    const className = allowedClasses.has(character?.className) ? character.className : "Unknown";
    return { id, className };
  });
}

function ensureConfigured(env) {
  if (!getApiKey(env)) {
    const error = new Error("BUNGIE_API_KEY is not configured.");
    error.status = 503;
    error.code = "missing_bungie_api_key";
    error.publicMessage = "The profile service is temporarily unavailable.";
    throw error;
  }
}

function getApiKey(env) {
  return String(env?.BUNGIE_API_KEY || "").trim();
}

function getManifestLocale(env) {
  return String(env?.BUNGIE_MANIFEST_LOCALE || "en").trim() || "en";
}

function absoluteBungiePath(value) {
  if (!value || typeof value !== "string") {
    return null;
  }
  if (value.startsWith("https://www.bungie.net/")) {
    return value;
  }
  if (value.startsWith("/")) {
    return `${BUNGIE_ORIGIN}${value}`;
  }
  return null;
}

function formatDisplayName(entry) {
  const name = entry?.bungieGlobalDisplayName || entry?.displayName || entry?.LastSeenDisplayName || "Guardian";
  const code = entry?.bungieGlobalDisplayNameCode;
  if (code !== undefined && code !== null && Number(code) > 0) {
    return `${name}#${code}`;
  }
  return String(name);
}

function formatMinutes(minutes) {
  const safe = Math.max(0, Number(minutes) || 0);
  const hours = Math.floor(safe / 60);
  return `${hours.toLocaleString("en-US")} hours`;
}

function normalizeColor(color) {
  if (!color || typeof color !== "object") {
    return null;
  }
  return {
    red: asNumber(color.red),
    green: asNumber(color.green),
    blue: asNumber(color.blue),
    alpha: asNumber(color.alpha)
  };
}

function percent(value, total) {
  if (!total) {
    return 0;
  }
  return Math.round((Number(value || 0) / Number(total)) * 100);
}

function asNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function htmlResponse(body) {
  return new Response(body, {
    headers: {
      ...securityHeaders(),
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

function crawlerResponse(body, contentType) {
  return new Response(body, {
    headers: {
      ...securityHeaders(),
      "content-type": contentType,
      "cache-control": "public, max-age=3600"
    }
  });
}

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...securityHeaders(),
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extraHeaders
    }
  });
}

function operationalResponse(response, requestId, startedAt) {
  const headers = new Headers(response.headers);
  headers.set("x-request-id", requestId);
  headers.set("server-timing", `app;dur=${Math.max(0, Date.now() - startedAt)}`);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

function notFound() {
  return jsonResponse({ error: "Not found.", code: "not_found" }, 404);
}

function securityHeaders() {
  return {
    "content-security-policy": "default-src 'self'; connect-src 'self'; img-src 'self' https://www.bungie.net data:; script-src 'self'; style-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    "referrer-policy": "no-referrer",
    "x-content-type-options": "nosniff",
    "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()"
  };
}

function enforceRateLimit(request, now = Date.now(), cost = 1) {
  const forwarded = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "anonymous";
  const clientKey = forwarded.split(",", 1)[0].trim().slice(0, 64) || "anonymous";
  const existing = requestBuckets.get(clientKey);
  const bucket = !existing || now - existing.startedAt >= RATE_LIMIT_WINDOW_MS
    ? { startedAt: now, count: 0 }
    : existing;
  bucket.count += Math.max(1, Math.floor(Number(cost) || 1));
  requestBuckets.set(clientKey, bucket);

  if (requestBuckets.size > 1_000) {
    for (const [key, value] of requestBuckets) {
      if (now - value.startedAt >= RATE_LIMIT_WINDOW_MS) requestBuckets.delete(key);
    }
  }

  if (bucket.count > RATE_LIMIT_REQUESTS) {
    const error = new Error("Request rate exceeded.");
    error.status = 429;
    error.code = "rate_limited";
    error.publicMessage = "Too many profile requests. Try again in a minute.";
    throw error;
  }
}

function renderRobots(origin) {
  return `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`;
}

function renderSitemap(origin) {
  const siteUrl = `${escapeHtmlAttribute(origin)}/`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${siteUrl}</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>\n`;
}

function renderIndex(origin) {
  const socialImageUrl = `${escapeHtmlAttribute(origin)}/og.png`;
  const canonicalUrl = `${escapeHtmlAttribute(origin)}/`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Guardian Field Ledger</title>
  <meta name="description" content="Destiny 2 character, activity, collection, clan, and gear intelligence across linked platforms.">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="${canonicalUrl}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="Guardian Field Ledger">
  <meta property="og:description" content="A secure, full-stack Destiny 2 player intelligence dashboard.">
  <meta property="og:url" content="${canonicalUrl}">
  <meta property="og:image" content="${socialImageUrl}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="Guardian Field Ledger">
  <meta name="twitter:description" content="A secure, full-stack Destiny 2 player intelligence dashboard.">
  <meta name="twitter:image" content="${socialImageUrl}">
  <meta name="theme-color" content="#050708">
  <link rel="preload" as="image" href="/screenshot.jpeg" fetchpriority="high">
  <link rel="stylesheet" href="/assets/app.css">
</head>
<body>
  <a class="skip-link" href="#dashboard">Skip to Guardian dashboard</a>
  <main class="command-shell">
    <aside class="query-rail" aria-label="Guardian lookup">
      <div class="brand-row">
        <span class="sigil" aria-hidden="true"><i></i></span>
        <div>
          <p class="eyebrow">Vanguard intelligence network</p>
          <h1>Guardian Field Ledger</h1>
        </div>
      </div>

      <form class="lookup-form" id="lookup-form">
        <label for="bungie-name">Guardian lookup</label>
        <div class="search-row">
          <input id="bungie-name" name="bungieName" type="text" inputmode="text" autocomplete="off" spellcheck="false" placeholder="Guardian#1234" maxlength="64" required>
          <button type="submit" id="lookup-button">Find Guardian</button>
        </div>
      </form>

      <div class="status-stack">
        <div class="status-pill muted" id="request-status" role="status" aria-live="polite">Network ready</div>
      </div>

      <nav class="tab-list" id="view-tabs" role="tablist" aria-label="Dashboard views" hidden>
        <button type="button" class="active" data-tab="overview" data-index="01" role="tab" aria-selected="true" aria-controls="panel-overview">Overview</button>
        <button type="button" data-tab="gear" data-index="02" role="tab" aria-selected="false" aria-controls="panel-gear" tabindex="-1">Gear</button>
        <button type="button" data-tab="activity" data-index="03" role="tab" aria-selected="false" aria-controls="panel-activity" tabindex="-1">Activity</button>
        <button type="button" data-tab="collections" data-index="04" role="tab" aria-selected="false" aria-controls="panel-collections" tabindex="-1">Collections</button>
        <button type="button" data-tab="journey" data-index="05" role="tab" aria-selected="false" aria-controls="panel-journey" tabindex="-1">Timeline</button>
      </nav>

      <div class="mode-stack" id="mode-stack" hidden></div>
    </aside>

    <section class="dashboard" id="dashboard" aria-label="Guardian dashboard">
      <section class="empty-state" id="empty-state">
        <div class="empty-reticle" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="empty-readout" aria-hidden="true">
          <span>VNG // 7A</span>
          <span>EDZ 48.928N</span>
          <span>LINK STANDBY</span>
        </div>
        <div class="empty-copy">
          <p class="eyebrow">The Director is listening</p>
          <h2>Eyes up<br>Guardian.</h2>
          <p>Resolve a Bungie identity and open a unified record of combat, progression, gear, collections, and linked worlds.</p>
          <div class="empty-tags" aria-label="Available intelligence">
            <span>Combat record</span>
            <span>Loadouts</span>
            <span>Triumphs</span>
          </div>
        </div>
      </section>

      <div class="profile-content" id="profile-content" hidden>
      <header class="dashboard-toolbar">
        <div>
          <span>Active telemetry scope</span>
          <strong id="scope-summary">Linked profiles</strong>
        </div>
        <div class="platform-filter" id="platform-filter" role="group" aria-label="Filter stats by linked platform"></div>
      </header>

      <header class="hero-panel" id="hero-panel">
        <img class="hero-emblem" id="hero-emblem" alt="" hidden>
        <div class="orbit-map" aria-hidden="true">
          <span class="traveler"></span>
          <span class="ring ring-a"></span>
          <span class="ring ring-b"></span>
          <span class="ring ring-c"></span>
        </div>
        <div class="hero-copy">
          <p class="eyebrow" id="account-platform">Guardian profile</p>
          <h2 id="account-name" tabindex="-1">Guardian</h2>
          <div class="hero-meta" id="hero-meta"></div>
        </div>
        <div class="hero-transmission">
          <span>Live telemetry</span>
          <time id="updated-at">Live public data</time>
        </div>
      </header>

      <section class="tab-panel active" data-panel="overview" id="panel-overview" role="tabpanel">
        <div class="metrics-grid" id="metrics-grid"></div>
        <div class="overview-grid">
          <section class="panel-block">
            <div class="section-head">
              <h3>Character roster</h3>
              <p id="character-count">Active characters</p>
            </div>
            <div class="character-grid" id="character-grid"></div>
          </section>
          <section class="panel-block">
            <div class="section-head">
              <h3>Account links</h3>
              <p id="link-count">Linked platforms</p>
            </div>
            <div class="identity-grid" id="identity-grid"></div>
          </section>
        </div>
      </section>

      <section class="tab-panel" data-panel="gear" id="panel-gear" role="tabpanel" hidden>
        <div class="section-head">
          <h3>Equipped loadouts</h3>
          <p id="gear-count">Public equipment</p>
        </div>
        <div class="gear-grid" id="gear-grid"></div>
      </section>

      <section class="tab-panel" data-panel="activity" id="panel-activity" role="tabpanel" hidden>
        <div class="activity-layout">
          <section class="panel-block">
            <div class="section-head">
              <h3>Activity matrix</h3>
              <p id="activity-kills">All-time clears and matches</p>
            </div>
            <div class="activity-bars" id="activity-bars"></div>
          </section>
          <section class="panel-block">
            <div class="section-head">
              <h3>Weapon pattern</h3>
              <p>All-time PvE</p>
            </div>
            <div class="weapon-list" id="weapon-list"></div>
          </section>
        </div>
        <section class="panel-block">
          <div class="section-head">
            <h3>Recent deployments</h3>
            <p id="recent-count">Latest character</p>
          </div>
          <div class="recent-list" id="recent-list"></div>
        </section>
      </section>

      <section class="tab-panel" data-panel="collections" id="panel-collections" role="tabpanel" hidden>
        <section class="panel-block collection-console">
          <div class="section-head">
            <h3>Collection progress</h3>
            <p id="collection-subtitle">Public profile state</p>
          </div>
          <div class="collection-overview">
            <div class="collection-meter">
              <svg class="collection-ring" viewBox="0 0 120 120" aria-hidden="true">
                <circle class="collection-ring-track" cx="60" cy="60" r="51"></circle>
                <circle class="collection-ring-value" id="collection-ring-value" cx="60" cy="60" r="51"></circle>
              </svg>
              <div class="collection-meter-copy">
                <span>Items acquired</span>
                <strong id="collection-count">Unavailable</strong>
                <small id="collection-status">Not loaded</small>
              </div>
            </div>
            <div class="collection-grid" id="collection-grid"></div>
          </div>
        </section>
      </section>

      <section class="tab-panel" data-panel="journey" id="panel-journey" role="tabpanel" hidden>
        <div class="journey-summary" aria-label="Guardian timeline summary">
          <article>
            <span>First signal</span>
            <strong id="journey-start">Scanning archive</strong>
          </article>
          <article>
            <span>Observed span</span>
            <strong id="journey-span">Pending</strong>
          </article>
          <article>
            <span>Eras with activity</span>
            <strong id="journey-era-count">Pending</strong>
          </article>
        </div>
        <div class="journey-layout">
          <section class="panel-block">
            <div class="section-head">
              <div>
                <h3>Guardian timeline</h3>
                <p id="journey-status" role="status" aria-live="polite">Open this timeline to resolve the earliest retained activity</p>
              </div>
              <div class="journey-legend" aria-label="Timeline legend">
                <span class="is-verified">Guardian record</span>
                <span class="is-played">Played</span>
                <span class="is-unplayed">No activity found</span>
              </div>
            </div>
            <ol class="journey-timeline" id="journey-timeline"></ol>
          </section>
          <aside class="journey-legacy" aria-label="Career milestones">
            <div class="section-head">
              <div>
                <h3>Career milestones</h3>
                <p>Derived from live all-time totals</p>
              </div>
            </div>
            <div class="achievement-grid" id="achievement-grid"></div>
            <p class="journey-note" id="journey-note">Bungie does not expose exact completion dates for most Triumphs.</p>
          </aside>
        </div>
      </section>

      <div class="warnings" id="warnings" aria-live="polite"></div>
      </div>
    </section>
  </main>
  <script type="module" src="/assets/app.js"></script>
</body>
</html>`;
}

function escapeHtmlAttribute(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export {
  enforceRateLimit,
  findActivityInRange,
  findOldestRecordedActivity,
  normalizeHistoricalStats,
  parseBungieName,
  summarizeActivity,
  summarizeSearchMemberships
};
