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
  history: [
    { capturedAt: "2026-01-05T18:20:00Z", power: 1990, triumphScore: 171220, collectionPercent: 76, raidClears: 350, dungeonClears: 132, pveKills: 2140118, pvpKd: 1.31, commendationScore: 3010 },
    { capturedAt: "2026-02-09T18:20:00Z", power: 1998, triumphScore: 175480, collectionPercent: 78, raidClears: 368, dungeonClears: 140, pveKills: 2218200, pvpKd: 1.32, commendationScore: 3188 },
    { capturedAt: "2026-03-16T18:20:00Z", power: 2004, triumphScore: 178110, collectionPercent: 79, raidClears: 379, dungeonClears: 147, pveKills: 2281520, pvpKd: 1.34, commendationScore: 3350 },
    { capturedAt: "2026-04-20T18:20:00Z", power: 2010, triumphScore: 180840, collectionPercent: 80, raidClears: 392, dungeonClears: 154, pveKills: 2350440, pvpKd: 1.35, commendationScore: 3514 },
    { capturedAt: "2026-05-18T18:20:00Z", power: 2016, triumphScore: 182910, collectionPercent: 81, raidClears: 405, dungeonClears: 161, pveKills: 2419778, pvpKd: 1.37, commendationScore: 3670 },
    { capturedAt: "2026-06-04T18:20:00Z", power: 2021, triumphScore: 184760, collectionPercent: 82, raidClears: 417, dungeonClears: 168, pveKills: 2480118, pvpKd: 1.38, commendationScore: 3818 }
  ],
  storage: { enabled: true, persisted: true, reason: "created" },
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
        item.setAttribute("aria-selected", String(item === button));
        item.tabIndex = item === button ? 0 : -1;
      }
      for (const panel of panels) {
        const visible = panel.dataset.panel === button.dataset.tab;
        panel.classList.toggle("active", visible);
        panel.hidden = !visible;
      }
    });
    button.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
        return;
      }
      event.preventDefault();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      const index = buttons.indexOf(button);
      const next = buttons[(index + direction + buttons.length) % buttons.length];
      next.focus();
      next.click();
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
  renderProgress(profile);
  renderCharacters(profile.characters);
  renderIdentity(profile);
  renderGear(profile.characters);
  renderActivity(profile.activity);
  renderRecent(profile.recentActivities || []);
  renderExotics(profile.exotics);
  renderCollections(profile);
  renderWarnings(profile.warnings || []);
}

function renderProgress(profile) {
  const history = Array.isArray(profile.history) ? profile.history : [];
  const controls = document.querySelector("#trend-controls");
  const metrics = [
    { key: "power", label: "Power", format: formatNumber },
    { key: "triumphScore", label: "Triumphs", format: formatNumber },
    { key: "raidClears", label: "Raids", format: formatNumber },
    { key: "pveKills", label: "PvE kills", format: formatCompact }
  ];
  controls.innerHTML = metrics.map((metric, index) => `
    <button type="button" class="${index === 0 ? "active" : ""}" data-trend-metric="${metric.key}">${metric.label}</button>
  `).join("");

  const draw = (metric) => {
    for (const button of controls.querySelectorAll("button")) {
      button.classList.toggle("active", button.dataset.trendMetric === metric.key);
    }
    drawTrendChart(history, metric);
  };
  for (const button of controls.querySelectorAll("button")) {
    button.addEventListener("click", () => {
      const metric = metrics.find((item) => item.key === button.dataset.trendMetric);
      if (metric) draw(metric);
    });
  }
  draw(metrics[0]);

  document.querySelector("#history-summary").textContent = history.length > 1
    ? `${history.length} snapshots across ${formatDateRange(history)}`
    : history.length === 1
      ? "First snapshot recorded; trends appear after stats change"
      : "No durable snapshots are available yet";
  document.querySelector("#storage-status").textContent = profile.storage?.enabled
    ? profile.storage.persisted ? "Snapshot recorded" : "History current"
    : "Database binding unavailable";
  document.querySelector("#snapshot-list").innerHTML = history.slice().reverse().slice(0, 8).map((snapshot) => `
    <article class="snapshot-row">
      <time>${escapeHtml(formatDate(snapshot.capturedAt))}</time>
      <span>Power <strong>${formatNumber(snapshot.power)}</strong></span>
      <span>Triumphs <strong>${formatNumber(snapshot.triumphScore)}</strong></span>
      <span>Raids <strong>${formatNumber(snapshot.raidClears)}</strong></span>
      <span>Collection <strong>${formatNumber(snapshot.collectionPercent)}%</strong></span>
    </article>
  `).join("") || "<p>No profile snapshots yet. Load a live Guardian to create the first one.</p>";
}

function drawTrendChart(history, metric) {
  const host = document.querySelector("#trend-chart");
  if (!history.length) {
    host.innerHTML = "<p>Load a live Guardian to begin a progress timeline.</p>";
    return;
  }
  const width = 900;
  const height = 280;
  const padding = { top: 34, right: 28, bottom: 42, left: 62 };
  const values = history.map((item) => Number(item[metric.key]) || 0);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = Math.max(1, max - min);
  const points = values.map((value, index) => {
    const x = padding.left + (history.length === 1 ? 0 : index / (history.length - 1)) * (width - padding.left - padding.right);
    const y = padding.top + (1 - (value - min) / spread) * (height - padding.top - padding.bottom);
    return { x, y, value, capturedAt: history[index].capturedAt };
  });
  const path = points.map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
  const area = `${path} L${points.at(-1).x.toFixed(1)},${height - padding.bottom} L${points[0].x.toFixed(1)},${height - padding.bottom} Z`;
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const y = padding.top + ratio * (height - padding.top - padding.bottom);
    const label = metric.format(max - ratio * spread);
    return `<line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}"/><text x="${padding.left - 10}" y="${y + 4}" text-anchor="end">${escapeHtml(label)}</text>`;
  }).join("");
  const pointsMarkup = points.map((point) => `
    <circle cx="${point.x}" cy="${point.y}" r="5"><title>${escapeHtml(metric.label)}: ${escapeHtml(metric.format(point.value))} on ${escapeHtml(formatDate(point.capturedAt))}</title></circle>
  `).join("");
  host.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(metric.label)} progress across ${history.length} snapshots">
      <g class="chart-grid">${gridLines}</g>
      <path class="chart-area" d="${area}"></path>
      <path class="chart-line" d="${path}"></path>
      <g class="chart-points">${pointsMarkup}</g>
      <text class="chart-start" x="${padding.left}" y="${height - 12}">${escapeHtml(formatShortDate(history[0].capturedAt))}</text>
      <text class="chart-end" x="${width - padding.right}" y="${height - 12}" text-anchor="end">${escapeHtml(formatShortDate(history.at(-1).capturedAt))}</text>
    </svg>
  `;
}

function renderHero(profile, character) {
  const hero = document.querySelector("#hero-panel");
  const emblem = document.querySelector("#hero-emblem");
  if (isBungieImage(character?.emblemBackgroundPath)) {
    emblem.src = character.emblemBackgroundPath;
    emblem.hidden = false;
    hero.classList.add("has-emblem");
  } else {
    emblem.removeAttribute("src");
    emblem.hidden = true;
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
    const emblem = isBungieImage(character.emblemBackgroundPath)
      ? `<img class="character-emblem" src="${character.emblemBackgroundPath}" alt="">`
      : "";
    const equippedExotics = (character.equipment || []).filter((item) => item.isExotic).slice(0, 2);
    article.innerHTML = `
      ${emblem}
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
        <progress class="bar-track" max="100" value="${width}" aria-label="${escapeHtml(entry.label)} relative activity volume"></progress>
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
        <progress max="100" value="${width}" aria-label="${escapeHtml(weapon.label)} relative kill count"></progress>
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
  const percentComplete = Math.max(0, Math.min(100, exotics?.percent || 0));
  const circumference = 2 * Math.PI * 51;
  document.querySelector("#exotic-ring-value").setAttribute(
    "stroke-dasharray",
    `${(circumference * percentComplete / 100).toFixed(2)} ${circumference.toFixed(2)}`
  );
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
    <article class="collection-card">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(formatNumber(value))}${typeof total === "number" ? `/${escapeHtml(formatNumber(total))}` : ""}</strong>
      <small>${pct == null ? escapeHtml(String(total)) : `${pct}%`}</small>
      <progress max="100" value="${pct == null ? 100 : Math.max(0, Math.min(100, pct))}" aria-label="${escapeHtml(label)} completion"></progress>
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

function formatShortDate(value) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(value));
}

function formatDateRange(history) {
  return `${formatShortDate(history[0].capturedAt)}–${formatShortDate(history.at(-1).capturedAt)}`;
}

function formatCompact(value) {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(Number(value || 0));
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
