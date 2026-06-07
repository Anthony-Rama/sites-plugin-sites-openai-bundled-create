const demoProfile = {
  account: {
    displayName: "Astra-7#0421",
    membershipTypeName: "Steam",
    characterCount: 3,
    dateLastPlayed: "2026-06-04T18:20:00Z"
  },
  linkedProfiles: [
    { membershipTypeName: "Steam", displayName: "Astra-7#0421", isPublic: true },
    { membershipTypeName: "Epic", displayName: "Astra Prime", isPublic: true }
  ],
  clan: {
    name: "Prismatic Fireteam",
    callsign: "PRSM",
    memberCount: 91,
    motto: "Stars over steel."
  },
  totals: {
    timePlayedMinutes: 318420,
    timePlayedLabel: "5.3k hours",
    highestPower: 2021,
    triumphScore: 184760,
    collectionsAcquired: 4837,
    collectionsVisible: 5921,
    collectionPercent: 82,
    recordsCompleted: 2120,
    recordsVisible: 2870,
    recordPercent: 74
  },
  collections: {
    visible: 5921,
    acquired: 4837,
    locked: 1084,
    hidden: 328,
    percent: 82
  },
  records: {
    visible: 2870,
    completed: 2120,
    redeemed: 1880,
    percent: 74
  },
  craftables: {
    visible: 146,
    unlocked: 92,
    percent: 63
  },
  metrics: {
    tracked: 317,
    visible: 317
  },
  commendations: {
    totalScore: 3818,
    best: 742
  },
  activity: {
    raidClears: 417,
    storyMissions: 1284,
    strikes: 2308,
    nightfalls: 722,
    dungeons: 168,
    pveKills: 2480118,
    precisionKills: 721902,
    pvpMatches: 1512,
    pvpKd: 1.38,
    trialsMatches: 244,
    ironBannerMatches: 420,
    gambitMatches: 318,
    breakdown: [
      { label: "Raids", value: 417, tone: "solar" },
      { label: "Dungeons", value: 168, tone: "void" },
      { label: "Missions", value: 1284, tone: "arc" },
      { label: "Strikes", value: 2308, tone: "stasis" },
      { label: "Nightfalls", value: 722, tone: "strand" },
      { label: "Crucible", value: 1512, tone: "crimson" },
      { label: "Gambit", value: 318, tone: "gambit" },
      { label: "Trials", value: 244, tone: "trials" }
    ],
    weapons: [
      { label: "Hand Cannon", value: 410382 },
      { label: "Bow", value: 201120 },
      { label: "Pulse Rifle", value: 178444 },
      { label: "Fusion", value: 99420 },
      { label: "Sword", value: 77014 }
    ]
  },
  exotics: {
    status: "ready",
    acquired: 124,
    total: 151,
    percent: 82,
    label: "124/151",
    detail: "Public collection state"
  },
  characters: [
    {
      id: "1",
      className: "Warlock",
      raceName: "Awoken",
      genderName: "Female",
      light: 2021,
      level: 50,
      minutesPlayed: 139260,
      artifactPowerBonus: 18,
      lastPlayed: "2026-06-04T18:20:00Z",
      emblemBackgroundPath: null,
      equipment: demoEquipment("Warlock")
    },
    {
      id: "2",
      className: "Titan",
      raceName: "Exo",
      genderName: "Male",
      light: 2017,
      level: 50,
      minutesPlayed: 104820,
      artifactPowerBonus: 16,
      lastPlayed: "2026-05-29T22:10:00Z",
      emblemBackgroundPath: null,
      equipment: demoEquipment("Titan")
    },
    {
      id: "3",
      className: "Hunter",
      raceName: "Human",
      genderName: "Female",
      light: 2014,
      level: 50,
      minutesPlayed: 74340,
      artifactPowerBonus: 14,
      lastPlayed: "2026-05-12T01:44:00Z",
      emblemBackgroundPath: null,
      equipment: demoEquipment("Hunter")
    }
  ],
  recentActivities: [
    { name: "Salvation's Edge", mode: "Raid", period: "2026-06-04T18:20:00Z", kills: 722, deaths: 8, completed: true, durationSeconds: 4280 },
    { name: "The Glassway", mode: "Nightfall", period: "2026-06-03T01:11:00Z", kills: 214, deaths: 4, completed: true, durationSeconds: 1324 },
    { name: "Control", mode: "Crucible", period: "2026-06-02T23:31:00Z", kills: 29, deaths: 18, completed: true, durationSeconds: 604 }
  ],
  warnings: [],
  updatedAt: null
};

const state = {
  profile: demoProfile,
  configured: false,
  busy: false
};

const form = document.querySelector("#lookup-form");
const statusNode = document.querySelector("#request-status");
const configNode = document.querySelector("#config-status");
const membershipList = document.querySelector("#membership-list");
const lookupButton = document.querySelector("#lookup-button");

renderProfile(demoProfile);
setupTabs();
loadConfig();

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(form);
  setBusy(true, "Searching Bungie profile");
  membershipList.replaceChildren();
  try {
    const result = await apiPost("/api/search", {
      bungieName: data.get("bungieName"),
      membershipType: data.get("membershipType")
    });
    if (!result.memberships.length) {
      setStatus("No Destiny profile found for that Bungie name.", true);
      return;
    }
    if (result.memberships.length === 1) {
      await loadStats(result.memberships[0]);
      return;
    }
    renderMemberships(result.memberships);
    setStatus("Choose a linked profile.", false);
  } catch (error) {
    setStatus(error.message, true);
  } finally {
    setBusy(false);
  }
});

async function loadConfig() {
  try {
    const response = await fetch("/api/config", { headers: { accept: "application/json" } });
    const config = await response.json();
    state.configured = Boolean(config.configured);
    configNode.textContent = state.configured ? "Live Bungie API ready" : "BUNGIE_API_KEY missing";
    configNode.classList.toggle("warning", !state.configured);
  } catch {
    configNode.textContent = "API status unavailable";
    configNode.classList.add("warning");
  }
}

function setupTabs() {
  const buttons = [...document.querySelectorAll("[data-tab]")];
  const panels = [...document.querySelectorAll("[data-panel]")];
  for (const button of buttons) {
    button.addEventListener("click", () => {
      for (const item of buttons) {
        item.classList.toggle("active", item === button);
      }
      for (const panel of panels) {
        const visible = panel.dataset.panel === button.dataset.tab;
        panel.classList.toggle("active", visible);
        panel.hidden = !visible;
      }
    });
  }
}

function renderMemberships(memberships) {
  membershipList.replaceChildren();
  for (const membership of memberships) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "membership-option";
    button.innerHTML = `
      <span>${escapeHtml(membership.displayName)}</span>
      <small>${escapeHtml(membership.membershipTypeName)}</small>
    `;
    button.addEventListener("click", () => loadStats(membership));
    membershipList.append(button);
  }
}

async function loadStats(membership) {
  setBusy(true, `Loading ${membership.membershipTypeName} profile`);
  try {
    const profile = await apiPost("/api/stats", {
      membershipType: membership.membershipType,
      membershipId: membership.membershipId
    });
    state.profile = profile;
    renderProfile(profile);
    membershipList.replaceChildren();
    setStatus("Live Guardian profile loaded.", false);
  } catch (error) {
    setStatus(error.message, true);
  } finally {
    setBusy(false);
  }
}

function renderProfile(profile) {
  const primaryCharacter = profile.characters[0];
  document.querySelector("#account-name").textContent = profile.account.displayName || "Guardian";
  document.querySelector("#account-platform").textContent = profile.account.membershipTypeName || "Destiny";
  document.querySelector("#updated-at").textContent = profile.updatedAt ? `Updated ${formatDate(profile.updatedAt)}` : "Sample data";
  document.querySelector("#character-count").textContent = `${profile.characters.length} active character${profile.characters.length === 1 ? "" : "s"}`;
  document.querySelector("#link-count").textContent = `${profile.linkedProfiles.length || 0} linked profile${profile.linkedProfiles.length === 1 ? "" : "s"}`;

  renderHero(profile, primaryCharacter);
  renderModeStack(profile);
  renderMetrics(profile);
  renderCharacters(profile.characters);
  renderIdentity(profile);
  renderGear(profile.characters);
  renderActivity(profile.activity);
  renderRecent(profile.recentActivities || []);
  renderExotics(profile.exotics);
  renderCollections(profile);
  renderWarnings(profile.warnings || []);
}

function renderHero(profile, character) {
  const hero = document.querySelector("#hero-panel");
  hero.style.removeProperty("--emblem");
  if (isBungieImage(character?.emblemBackgroundPath)) {
    hero.style.setProperty("--emblem", `url("${character.emblemBackgroundPath}")`);
    hero.classList.add("has-emblem");
  } else {
    hero.classList.remove("has-emblem");
  }

  const meta = [
    ["Power", profile.totals.highestPower],
    ["Time", profile.totals.timePlayedLabel],
    ["Last played", profile.account.dateLastPlayed ? formatDate(profile.account.dateLastPlayed) : "Unknown"]
  ];
  document.querySelector("#hero-meta").innerHTML = meta.map(([label, value]) => `
    <span><b>${escapeHtml(String(value))}</b>${escapeHtml(label)}</span>
  `).join("");
}

function renderModeStack(profile) {
  const items = [
    ["Public profile", profile.account.membershipTypeName || "Destiny"],
    ["Bungie API", state.configured ? "Ready" : "Missing key"],
    ["Data mode", "Read-only"]
  ];
  document.querySelector("#mode-stack").innerHTML = items.map(([label, value]) => `
    <div class="mode-line">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(String(value))}</strong>
    </div>
  `).join("");
}

function renderMetrics(profile) {
  const metrics = [
    ["Power", formatNumber(profile.totals.highestPower), "Pinnacle"],
    ["Time played", profile.totals.timePlayedLabel, "Account"],
    ["Triumph score", formatNumber(profile.totals.triumphScore), "Records"],
    ["Raid clears", formatNumber(profile.activity.raidClears), "Endgame"],
    ["Dungeons", formatNumber(profile.activity.dungeons), "Endgame"],
    ["Collections", `${profile.totals.collectionPercent || 0}%`, `${formatNumber(profile.totals.collectionsAcquired)}/${formatNumber(profile.totals.collectionsVisible)}`],
    ["PvE kills", formatNumber(profile.activity.pveKills), "Combatants"],
    ["PvP K/D", profile.activity.pvpKd || "0.00", `${formatNumber(profile.activity.pvpMatches)} matches`]
  ];
  document.querySelector("#metrics-grid").innerHTML = metrics.map(([label, value, detail]) => `
    <article class="metric-card">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(String(value))}</strong>
      <small>${escapeHtml(String(detail))}</small>
    </article>
  `).join("");
}

function renderCharacters(characters) {
  const grid = document.querySelector("#character-grid");
  grid.replaceChildren();
  for (const character of characters) {
    const article = document.createElement("article");
    article.className = `character-card ${classTone(character.className)}`;
    if (isBungieImage(character.emblemBackgroundPath)) {
      article.style.setProperty("--emblem", `url("${character.emblemBackgroundPath}")`);
      article.classList.add("has-emblem");
    }
    const equippedExotics = (character.equipment || []).filter((item) => item.isExotic).slice(0, 2);
    article.innerHTML = `
      <div class="character-top">
        <span>${escapeHtml(character.raceName)} ${escapeHtml(character.genderName)}</span>
        <h4>${escapeHtml(character.className)}</h4>
      </div>
      <div class="character-stats">
        <span>Power <strong>${formatNumber(character.light)}</strong></span>
        <span>${escapeHtml(formatMinutes(character.minutesPlayed))}</span>
        <span>Artifact +${formatNumber(character.artifactPowerBonus)}</span>
      </div>
      <div class="mini-exotics">
        ${equippedExotics.map((item) => `<b>${escapeHtml(item.name)}</b>`).join("") || "<b>No exotic equipped</b>"}
      </div>
    `;
    grid.append(article);
  }
}

function renderIdentity(profile) {
  const grid = document.querySelector("#identity-grid");
  const clan = profile.clan;
  const blocks = [];
  if (clan) {
    blocks.push(`
      <article class="identity-card clan-card">
        <span>Clan</span>
        <strong>${escapeHtml(clan.name)}${clan.callsign ? ` [${escapeHtml(clan.callsign)}]` : ""}</strong>
        <small>${formatNumber(clan.memberCount)} members</small>
      </article>
    `);
  }
  for (const linked of profile.linkedProfiles) {
    blocks.push(`
      <article class="identity-card">
        <span>${escapeHtml(linked.membershipTypeName)}</span>
        <strong>${escapeHtml(linked.displayName)}</strong>
        <small>${linked.isPublic ? "Public" : "Hidden"}</small>
      </article>
    `);
  }
  grid.innerHTML = blocks.join("") || `
    <article class="identity-card">
      <span>Account</span>
      <strong>${escapeHtml(profile.account.displayName || "Guardian")}</strong>
      <small>${escapeHtml(profile.account.membershipTypeName || "Destiny")}</small>
    </article>
  `;
}

function renderGear(characters) {
  const grid = document.querySelector("#gear-grid");
  const total = characters.reduce((sum, character) => sum + (character.equipment || []).length, 0);
  document.querySelector("#gear-count").textContent = `${formatNumber(total)} visible equipped items`;
  grid.innerHTML = characters.map((character) => `
    <section class="gear-column ${classTone(character.className)}">
      <div class="gear-heading">
        <span>${escapeHtml(character.className)}</span>
        <strong>${formatNumber(character.light)}</strong>
      </div>
      <div class="gear-list">
        ${(character.equipment || []).map(renderGearItem).join("") || "<p>No public equipment found.</p>"}
      </div>
    </section>
  `).join("");
}

function renderGearItem(item) {
  return `
    <article class="gear-item ${item.isExotic ? "exotic" : ""}">
      ${isBungieImage(item.icon) ? `<img src="${item.icon}" alt="">` : "<span class=\"gear-fallback\"></span>"}
      <div>
        <strong>${escapeHtml(item.name)}</strong>
        <span>${escapeHtml(item.slot)}${item.damageType ? ` / ${escapeHtml(item.damageType)}` : ""}</span>
      </div>
      <b>${item.power ? formatNumber(item.power) : escapeHtml(item.tier || "")}</b>
    </article>
  `;
}

function renderActivity(activity) {
  document.querySelector("#activity-kills").textContent = `PvE kills: ${formatNumber(activity.pveKills)}`;
  const max = Math.max(1, ...activity.breakdown.map((entry) => Number(entry.value) || 0));
  document.querySelector("#activity-bars").innerHTML = activity.breakdown.map((entry) => {
    const width = Math.max(4, Math.round(((Number(entry.value) || 0) / max) * 100));
    return `
      <div class="bar-row ${escapeHtml(entry.tone || "")}">
        <span>${escapeHtml(entry.label)}</span>
        <div class="bar-track"><i style="width:${width}%"></i></div>
        <strong>${formatNumber(entry.value)}</strong>
      </div>
    `;
  }).join("");

  const weaponMax = Math.max(1, ...activity.weapons.map((entry) => Number(entry.value) || 0));
  document.querySelector("#weapon-list").innerHTML = activity.weapons.map((weapon) => {
    const width = Math.max(4, Math.round(((Number(weapon.value) || 0) / weaponMax) * 100));
    return `
      <div class="weapon-row">
        <span>${escapeHtml(weapon.label)}</span>
        <strong>${formatNumber(weapon.value)}</strong>
        <i style="width:${width}%"></i>
      </div>
    `;
  }).join("") || "<p>No weapon stat breakdown available.</p>";
}

function renderRecent(activities) {
  document.querySelector("#recent-count").textContent = `${activities.length} recent activit${activities.length === 1 ? "y" : "ies"}`;
  document.querySelector("#recent-list").innerHTML = activities.map((activity) => `
    <article class="recent-item">
      ${isBungieImage(activity.icon) ? `<img src="${activity.icon}" alt="">` : "<span class=\"activity-fallback\"></span>"}
      <div>
        <strong>${escapeHtml(activity.name)}</strong>
        <span>${escapeHtml(activity.mode)} / ${activity.period ? escapeHtml(formatDate(activity.period)) : "Unknown time"}</span>
      </div>
      <div class="recent-stats">
        <b>${formatNumber(activity.kills)}</b>
        <span>${activity.completed ? "Complete" : "Incomplete"}</span>
      </div>
    </article>
  `).join("") || "<p>No recent public activities found.</p>";
}

function renderExotics(exotics) {
  const count = document.querySelector("#exotic-count");
  const status = document.querySelector("#exotic-status");
  const detail = document.querySelector("#exotic-detail");
  count.textContent = exotics?.label || "Unavailable";
  status.textContent = exotics?.status === "ready" ? `${exotics.percent || 0}% unlocked` : "Not available";
  detail.textContent = exotics?.detail || "Manifest lookup unavailable";
  document.querySelector(".exotic-meter").style.setProperty("--meter", `${Math.max(0, Math.min(100, exotics?.percent || 0))}%`);
}

function renderCollections(profile) {
  document.querySelector("#collection-subtitle").textContent = `${profile.totals.collectionPercent || 0}% collection / ${profile.totals.recordPercent || 0}% records`;
  const items = [
    ["Collections", profile.collections.acquired, profile.collections.visible, profile.collections.percent],
    ["Records", profile.records.completed, profile.records.visible, profile.records.percent],
    ["Craftables", profile.craftables.unlocked, profile.craftables.visible, profile.craftables.percent],
    ["Metrics", profile.metrics.visible, profile.metrics.tracked, percent(profile.metrics.visible, profile.metrics.tracked)],
    ["Commendations", profile.commendations.totalScore, "score", null],
    ["Redeemed records", profile.records.redeemed, profile.records.visible, percent(profile.records.redeemed, profile.records.visible)]
  ];
  document.querySelector("#collection-grid").innerHTML = items.map(([label, value, total, pct]) => `
    <article class="collection-card" style="--meter:${pct == null ? 100 : Math.max(0, Math.min(100, pct))}%">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(formatNumber(value))}${typeof total === "number" ? `/${escapeHtml(formatNumber(total))}` : ""}</strong>
      <small>${pct == null ? escapeHtml(String(total)) : `${pct}%`}</small>
      <i></i>
    </article>
  `).join("");
}

function renderWarnings(warnings) {
  const node = document.querySelector("#warnings");
  node.innerHTML = warnings.map((warning) => `<p>${escapeHtml(warning)}</p>`).join("");
}

async function apiPost(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json"
    },
    body: JSON.stringify(body)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || "Request failed.");
  }
  return payload;
}

function setBusy(busy, message) {
  state.busy = busy;
  lookupButton.disabled = busy;
  if (message) {
    setStatus(message, false);
  }
}

function setStatus(message, error) {
  statusNode.textContent = message;
  statusNode.classList.toggle("warning", Boolean(error));
}

function classTone(className) {
  const normalized = String(className || "").toLowerCase();
  if (normalized.includes("warlock")) return "warlock";
  if (normalized.includes("titan")) return "titan";
  if (normalized.includes("hunter")) return "hunter";
  return "guardian";
}

function demoEquipment(className) {
  return [
    { name: className === "Warlock" ? "Song of Flame" : "Prismatic Light", slot: "Subclass", tier: "Legendary", power: 0, damageType: "Solar" },
    { name: "Khvostov 7G-0X", slot: "Kinetic Weapons", tier: "Exotic", power: 2020, damageType: "Kinetic", isExotic: true },
    { name: "Nullify", slot: "Energy Weapons", tier: "Legendary", power: 2018, damageType: "Solar" },
    { name: "Edge Transit", slot: "Power Weapons", tier: "Legendary", power: 2022, damageType: "Void" },
    { name: className === "Titan" ? "Hazardous Propulsion" : className === "Hunter" ? "Celestial Nighthawk" : "Speaker's Sight", slot: "Helmet", tier: "Exotic", power: 2020, isExotic: true },
    { name: "Pale Heart Plate", slot: "Chest Armor", tier: "Legendary", power: 2019 }
  ];
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-US");
}

function formatMinutes(minutes) {
  const hours = Math.floor(Number(minutes || 0) / 60);
  if (hours >= 1000) {
    return `${Math.round(hours / 100) / 10}k hours`;
  }
  return `${hours.toLocaleString("en-US")} hours`;
}

function formatDate(value) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

function percent(value, total) {
  if (!total) return 0;
  return Math.round((Number(value || 0) / Number(total)) * 100);
}

function isBungieImage(value) {
  return typeof value === "string" && value.startsWith("https://www.bungie.net/");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}
