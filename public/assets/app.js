const state = {
  profile: null,
  profiles: new Map(),
  journeys: new Map(),
  activeScope: "overall",
  busy: false,
  requestSequence: 0,
  searchController: null,
  journeyController: null,
  journeySequence: 0
};

const destinyReleases = [
  { date: "2017-09-06", title: "Destiny 2", kind: "Launch", detail: "The Red War began and Guardians answered the call." },
  { date: "2017-12-05", title: "Curse of Osiris", kind: "Expansion", detail: "Mercury opened and Osiris returned from exile." },
  { date: "2018-05-08", title: "Warmind", kind: "Expansion", detail: "The campaign moved to Mars and the Warmind Rasputin." },
  { date: "2018-09-04", title: "Forsaken", kind: "Expansion", detail: "The Tangled Shore and Dreaming City reshaped the hunt." },
  { date: "2019-10-01", title: "Shadowkeep", kind: "Expansion", detail: "Guardians returned to the Moon and confronted the Pyramid." },
  { date: "2020-11-10", title: "Beyond Light", kind: "Expansion", detail: "Europa opened and Stasis entered the Guardian arsenal." },
  { date: "2022-02-22", title: "The Witch Queen", kind: "Expansion", detail: "Savathun's Throne World arrived with weapon crafting." },
  { date: "2023-02-28", title: "Lightfall", kind: "Expansion", detail: "The war reached Neomuna and Guardians mastered Strand." },
  { date: "2024-06-04", title: "The Final Shape", kind: "Expansion", detail: "The Pale Heart and Prismatic closed the Light and Darkness saga." },
  { date: "2025-07-15", title: "The Edge of Fate", kind: "Expansion", detail: "Kepler opened the first chapter of the Fate saga." },
  { date: "2025-09-09", title: "Ash & Iron", kind: "Major update", detail: "Reclaim and new endgame challenges expanded the Portal era." },
  { date: "2025-12-02", title: "Renegades", kind: "Expansion", detail: "The Lawless Frontier began a new campaign among the stars." },
  { date: "2026-03-03", title: "Shadow & Order", kind: "Major update", detail: "The Year of Prophecy entered its final major chapter." },
  { date: "2026-06-09", title: "Monument of Triumph", kind: "Final update", detail: "Destiny 2's final live-service update celebrated every Guardian legacy." }
];

const select = (selector) => typeof document === "undefined" ? null : document.querySelector(selector);
const form = select("#lookup-form");
const statusNode = select("#request-status");
const lookupButton = select("#lookup-button");
const lookupInput = select("#bungie-name");
const emptyState = select("#empty-state");
const profileContent = select("#profile-content");
const platformFilter = select("#platform-filter");
const scopeSummary = select("#scope-summary");
const viewTabs = select("#view-tabs");
const modeStack = select("#mode-stack");

if (form) {
  setupTabs();
  form.addEventListener("submit", handleSearch);
}

async function handleSearch(event) {
  event.preventDefault();
  const data = new FormData(form);
  const requestSequence = ++state.requestSequence;
  state.searchController?.abort();
  state.journeyController?.abort();
  state.journeys.clear();
  state.searchController = new AbortController();
  setBusy(true, "Resolving linked profiles");
  try {
    const result = await apiPost("/api/search", {
      bungieName: data.get("bungieName"),
      membershipType: -1
    }, state.searchController.signal);
    if (requestSequence !== state.requestSequence) return;
    if (!result.memberships.length) {
      setStatus("No public Destiny profile found for that Bungie name.", true);
      return;
    }
    await loadLinkedProfiles(result.memberships, state.searchController.signal);
    if (requestSequence !== state.requestSequence) return;
  } catch (error) {
    if (error.name === "AbortError" || requestSequence !== state.requestSequence) return;
    setStatus(error.message, true);
  } finally {
    if (requestSequence === state.requestSequence) setBusy(false);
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
        if (visible) replayAnimation(panel, "panel-enter");
      }
      if (button.dataset.tab === "journey") {
        void loadJourneyForActiveScope();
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

async function loadLinkedProfiles(memberships, signal) {
  const loadedProfiles = new Map();
  const knownMemberships = new Map();
  const attempted = new Set();
  const rememberMemberships = (items) => {
    for (const membership of items || []) {
      if (!membership?.membershipId) continue;
      knownMemberships.set(profileKey(membership), membership);
    }
  };
  rememberMemberships(memberships);
  const loadBatch = async (batch) => {
    const unique = batch.filter((membership) => {
      const key = profileKey(membership);
      if (!membership?.membershipId || attempted.has(key)) return false;
      attempted.add(key);
      return true;
    });
    const results = await Promise.allSettled(unique.map((membership) => loadStats(membership, signal)));
    for (const result of results) {
      if (result.status === "fulfilled") {
        loadedProfiles.set(profileKey(result.value), result.value);
      }
    }
    return results.filter((result) => result.status === "fulfilled").map((result) => result.value);
  };

  const initialProfiles = await loadBatch(memberships);
  const discovered = initialProfiles.flatMap((profile) => profile.linkedProfiles || [])
    .filter((membership) => membership.isPublic !== false);
  rememberMemberships(discovered);
  await loadBatch(discovered);
  if (signal?.aborted) throw new DOMException("Search cancelled.", "AbortError");

  if (!loadedProfiles.size) {
    throw new Error("The linked profiles were found, but their public Destiny data could not be loaded.");
  }

  const resolvedProfiles = resolveCrossSaveProfiles(
    [...loadedProfiles.values()],
    [...knownMemberships.values()]
  );
  state.profiles = new Map(resolvedProfiles.map((profile) => [profileKey(profile), profile]));
  state.journeys.clear();
  renderPlatformFilter();
  selectScope("overall");
  emptyState.hidden = true;
  profileContent.hidden = false;
  viewTabs.hidden = false;
  modeStack.hidden = false;
  const count = state.profiles.size;
  const projectedCount = resolvedProfiles.filter((profile) => profile.account?.isCrossSaveProjection).length;
  const crossSaveNote = projectedCount ? ` ${projectedCount} resolved through Cross Save.` : "";
  setStatus(`${count} linked platform${count === 1 ? "" : "s"} loaded.${crossSaveNote}`, false);
  animateDashboard("is-entering");
  document.querySelector("#account-name").focus({ preventScroll: true });
}

function renderPlatformFilter() {
  const options = platformOptions([...state.profiles.values()]);
  platformFilter.replaceChildren();
  const scopes = [
    { key: "overall", label: "Overall" },
    ...options.map((option) => ({ key: option.key, label: option.membershipTypeName }))
  ];
  for (const scope of scopes) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = scope.label;
    button.dataset.scope = scope.key;
    button.setAttribute("aria-pressed", String(scope.key === state.activeScope));
    button.addEventListener("click", () => selectScope(scope.key));
    platformFilter.append(button);
  }
}

function loadStats(membership, signal) {
  return apiPost("/api/stats", {
    membershipType: membership.membershipType,
    membershipId: membership.membershipId
  }, signal);
}

function selectScope(scope) {
  const profiles = [...state.profiles.values()];
  const profile = scope === "overall" ? aggregateProfiles(profiles) : state.profiles.get(scope);
  if (!profile) return;

  state.activeScope = scope;
  state.profile = profile;
  for (const button of platformFilter.querySelectorAll("button")) {
    const active = button.dataset.scope === scope;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }
  const consolidated = profile.scope?.profileCount || 1;
  scopeSummary.textContent = scope === "overall"
    ? `${consolidated} data source${consolidated === 1 ? "" : "s"} consolidated`
    : profile.account.isCrossSaveProjection
      ? `${profile.account.membershipTypeName} linked via ${profile.account.dataMembershipTypeName} Cross Save`
      : `${profile.account.membershipTypeName} profile`;
  renderProfile(profile);
  if (document.querySelector('[data-tab="journey"]')?.classList.contains("active")) {
    void loadJourneyForActiveScope();
  }
  if (!profileContent.hidden) animateDashboard("is-switching");
}

function renderProfile(profile) {
  const primaryCharacter = profile.characters[0];
  document.querySelector("#account-name").textContent = profile.account.displayName || "Guardian";
  document.title = `${profile.account.displayName || "Guardian"} | Guardian Field Ledger`;
  document.querySelector("#account-platform").textContent = profile.account.isCrossSaveProjection
    ? `${profile.account.membershipTypeName} (Cross Save)`
    : profile.account.membershipTypeName || "Destiny";
  document.querySelector("#updated-at").textContent = profile.updatedAt ? `Updated ${formatDate(profile.updatedAt)}` : "Live public data";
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
  renderJourney(profile, journeyForActiveScope());
  renderWarnings(profile.warnings || []);
}

function renderProgress(profile) {
  const history = Array.isArray(profile.history) ? profile.history : [];
  const isOverall = profile.scope?.type === "overall";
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

  document.querySelector("#history-summary").textContent = isOverall
    ? "Choose a platform above to inspect its durable timeline"
    : history.length > 1
    ? `${history.length} snapshots across ${formatDateRange(history)}`
    : history.length === 1
      ? "First snapshot recorded; trends appear after stats change"
      : "No durable snapshots are available yet";
  document.querySelector("#storage-status").textContent = isOverall
    ? "History remains isolated by profile"
    : profile.storage?.enabled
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
    emblem.decoding = "async";
    emblem.fetchPriority = "high";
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
  const isOverall = profile.scope?.type === "overall";
  const items = [
    ["Current scope", isOverall ? "Overall" : profile.account.membershipTypeName || "Destiny"],
    ["Profiles", isOverall ? profile.scope.profileCount : 1],
    ["Access", "Public data"],
    ["Mode", "Read-only"]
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
      ? `<img class="character-emblem" src="${character.emblemBackgroundPath}" alt="" loading="lazy" decoding="async">`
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
      ${isBungieImage(item.icon) ? `<img src="${item.icon}" alt="" loading="lazy" decoding="async">` : "<span class=\"gear-fallback\"></span>"}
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
      ${isBungieImage(activity.icon) ? `<img src="${activity.icon}" alt="" loading="lazy" decoding="async">` : "<span class=\"activity-fallback\"></span>"}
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

function journeySources() {
  const profiles = state.profile?.scope?.type === "overall"
    ? deduplicateCrossSaveProfiles([...state.profiles.values()])
    : [state.profile].filter(Boolean);
  const sources = new Map();
  for (const profile of profiles) {
    const account = profile.account || {};
    const membershipType = account.isCrossSaveProjection ? account.dataMembershipType : account.membershipType;
    const membershipId = account.isCrossSaveProjection ? account.dataMembershipId : account.membershipId;
    if (!membershipId || Number(membershipType) <= 0) continue;
    sources.set(`${Number(membershipType)}:${String(membershipId)}`, {
      membershipType: Number(membershipType),
      membershipId: String(membershipId),
      characters: (profile.characters || []).map((character) => ({
        id: String(character.id),
        className: character.className || "Unknown"
      }))
    });
  }
  return [...sources.values()];
}

function journeyScopeKey(sources = journeySources()) {
  return sources.map((source) => `${source.membershipType}:${source.membershipId}`).sort().join("|");
}

function journeyForActiveScope() {
  return state.journeys.get(journeyScopeKey()) || null;
}

async function loadJourneyForActiveScope() {
  if (!state.profile) return;
  const sources = journeySources();
  const scopeKey = journeyScopeKey(sources);
  if (!scopeKey) return;
  const existing = state.journeys.get(scopeKey);
  if (existing) {
    renderJourney(state.profile, existing);
    return;
  }

  const sequence = ++state.journeySequence;
  state.journeyController?.abort();
  state.journeyController = new AbortController();
  renderJourney(state.profile, { loading: true });
  try {
    const results = await Promise.all(sources.map((source) => apiPost("/api/journey", source, state.journeyController.signal)));
    if (sequence !== state.journeySequence || scopeKey !== journeyScopeKey()) return;
    const journey = combineJourneys(results.map((result) => result.journey));
    state.journeys.set(scopeKey, journey);
    renderJourney(state.profile, journey);
  } catch (error) {
    if (error.name === "AbortError" || sequence !== state.journeySequence) return;
    renderJourney(state.profile, { error: error.message || "Timeline history is temporarily unavailable." });
  }
}

function combineJourneys(journeys) {
  const characterStarts = journeys.flatMap((journey) => journey?.characterStarts || [])
    .sort((a, b) => dateValue(a.period) - dateValue(b.period));
  const latestDates = journeys.map((journey) => journey?.latest?.period).filter(Boolean).sort((a, b) => dateValue(a) - dateValue(b));
  const eraEvidence = new Map();
  for (const era of journeys.flatMap((journey) => journey?.eras || [])) {
    const current = eraEvidence.get(era.date);
    if (!current || (!current.played && era.played)) {
      eraEvidence.set(era.date, { ...era });
    } else if (current.played && era.played && dateValue(era.samplePeriod) < dateValue(current.samplePeriod)) {
      current.samplePeriod = era.samplePeriod;
    }
  }
  return {
    start: characterStarts[0] || null,
    latest: latestDates.length ? { period: latestDates.at(-1), label: "Latest recorded activity" } : null,
    characterStarts,
    eras: [...eraEvidence.values()],
    coverage: "retained_characters",
    note: journeys.find((journey) => journey?.note)?.note || "Played eras are verified from retained character activity."
  };
}

function buildJourneyEvents(profile, journey) {
  const startDate = journey?.start?.period || null;
  const latestDate = journey?.latest?.period || profile?.account?.dateLastPlayed || null;
  const startTime = dateValue(startDate);
  const latestTime = dateValue(latestDate);
  const eraEvidence = new Map((journey?.eras || []).map((era) => [era.date, era]));
  const events = destinyReleases.map((release) => {
    const releaseTime = dateValue(release.date);
    const relation = startTime && releaseTime < startTime
      ? "before"
      : latestTime && releaseTime > latestTime
        ? "after"
        : "active";
    const evidence = eraEvidence.get(release.date);
    const participation = journey?.loading
      ? "pending"
      : evidence?.played
        ? "played"
        : "not-found";
    return {
      ...release,
      relation,
      participation,
      samplePeriod: evidence?.samplePeriod || null,
      verified: false
    };
  });

  if (startDate) {
    events.push({
      date: startDate,
      title: journey.start.name || "Earliest recorded deployment",
      kind: journey.start.truncated ? "Earliest retained record" : "Timeline begins",
      detail: `${journey.start.className || "Guardian"} / ${journey.start.mode || "Activity"}${journey.start.truncated ? " / Earlier history may exist" : ""}`,
      relation: "active",
      verified: true
    });
  }
  if (latestDate) {
    events.push({
      date: latestDate,
      title: "Latest recorded activity",
      kind: "Current endpoint",
      detail: `${profile.account.displayName || "Guardian"} was last seen in this selected scope.`,
      relation: "active",
      verified: true
    });
  }

  return events.sort((a, b) => dateValue(a.date) - dateValue(b.date) || Number(a.verified) - Number(b.verified));
}

function renderJourney(profile, journey) {
  const timeline = document.querySelector("#journey-timeline");
  if (!timeline) return;
  const events = buildJourneyEvents(profile, journey);
  const startDate = journey?.start?.period || null;
  const latestDate = journey?.latest?.period || profile.account.dateLastPlayed || null;
  const releaseEvents = events.filter((event) => !event.verified);
  const playedReleases = releaseEvents.filter((event) => event.participation === "played").length;

  document.querySelector("#journey-start").textContent = startDate ? formatTimelineDate(startDate) : journey?.loading ? "Scanning archive" : "Unavailable";
  document.querySelector("#journey-span").textContent = startDate && latestDate ? formatJourneySpan(startDate, latestDate) : "Awaiting history";
  document.querySelector("#journey-era-count").textContent = startDate ? `${playedReleases} of ${releaseEvents.length}` : "Pending";
  document.querySelector("#journey-status").textContent = journey?.loading
    ? "Checking retained activity across each release era"
    : journey?.error
      ? journey.error
      : startDate
        ? `${playedReleases} release era${playedReleases === 1 ? " has" : "s have"} retained activity evidence`
        : "Open this timeline to resolve the earliest retained activity";
  document.querySelector("#journey-note").textContent = journey?.note
    || "Played eras are verified from retained character activity; deleted-character history is unavailable.";

  timeline.innerHTML = events.map((event) => `
    <li class="journey-event ${event.verified ? "verified" : "release"} ${event.relation} ${event.participation || ""}">
      <time datetime="${escapeHtml(String(event.date))}">${escapeHtml(formatTimelineDate(event.date, event.verified))}</time>
      <span class="journey-node" aria-hidden="true"></span>
      <article>
        <div>
          <span>${escapeHtml(event.kind)}</span>
          ${event.verified
            ? "<b>Verified</b>"
            : `<b>${event.participation === "played" ? "Played" : event.participation === "pending" ? "Checking activity" : "No activity found"}</b>`}
        </div>
        <h4>${escapeHtml(event.title)}</h4>
        <p>${escapeHtml(event.samplePeriod ? `${event.detail} Activity recorded ${formatTimelineDate(event.samplePeriod, true)}.` : event.detail)}</p>
      </article>
    </li>
  `).join("");

  const achievements = deriveCareerMilestones(profile);
  document.querySelector("#achievement-grid").innerHTML = achievements.map((achievement) => `
    <article class="achievement-card ${escapeHtml(achievement.tone)}">
      <span>${escapeHtml(achievement.category)}</span>
      <strong>${escapeHtml(achievement.title)}</strong>
      <small>${escapeHtml(achievement.detail)}</small>
    </article>
  `).join("") || `
    <article class="achievement-card">
      <span>Live record</span>
      <strong>Record in progress</strong>
      <small>Major milestones appear as public totals cross career thresholds.</small>
    </article>
  `;
}

function deriveCareerMilestones(profile) {
  const rules = [
    { category: "Raids", value: numberValue(profile.activity?.raidClears), thresholds: [1, 10, 50, 100], unit: "raid clears", tone: "solar" },
    { category: "Dungeons", value: numberValue(profile.activity?.dungeons), thresholds: [1, 10, 25, 50], unit: "dungeon clears", tone: "arc" },
    { category: "Vanguard", value: numberValue(profile.activity?.pveKills), thresholds: [10_000, 100_000, 500_000, 1_000_000], unit: "PvE kills", tone: "strand" },
    { category: "Crucible", value: numberValue(profile.activity?.pvpMatches), thresholds: [100, 500, 1_000, 5_000], unit: "matches", tone: "crimson" },
    { category: "Triumphs", value: numberValue(profile.totals?.triumphScore), thresholds: [5_000, 10_000, 25_000, 50_000], unit: "Triumph score", tone: "gold" },
    { category: "Exotics", value: numberValue(profile.exotics?.acquired), thresholds: [25, 50, 100, 200], unit: "Exotics acquired", tone: "void" }
  ];
  return rules.map((rule) => {
    const threshold = rule.thresholds.filter((value) => rule.value >= value).at(-1);
    if (!threshold) return null;
    return {
      category: rule.category,
      title: `${formatNumber(threshold)} ${rule.unit}`,
      detail: `${formatNumber(rule.value)} current total`,
      tone: rule.tone
    };
  }).filter(Boolean);
}

function formatTimelineDate(value, exact = false) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Unknown date";
  return new Intl.DateTimeFormat("en-US", exact
    ? { month: "short", day: "numeric", year: "numeric" }
    : { month: "short", year: "numeric" }).format(date);
}

function formatJourneySpan(start, end) {
  const days = Math.max(0, (dateValue(end) - dateValue(start)) / 86_400_000);
  if (days < 365) return `${Math.max(1, Math.round(days / 30.44))} months`;
  return `${(days / 365.25).toFixed(1)} years`;
}

function renderWarnings(warnings) {
  const node = document.querySelector("#warnings");
  node.innerHTML = warnings.map((warning) => `<p>${escapeHtml(warning)}</p>`).join("");
}

async function apiPost(url, body, signal) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json"
    },
    body: JSON.stringify(body),
    signal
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
  lookupButton.textContent = busy ? "Scanning" : "Find Guardian";
  form.setAttribute("aria-busy", String(busy));
  document.querySelector("#dashboard").setAttribute("aria-busy", String(busy));
  statusNode.classList.toggle("muted", !busy && !state.profile);
  statusNode.classList.toggle("is-loading", busy);
  statusNode.classList.toggle("success", !busy && Boolean(state.profile));
  if (message) {
    setStatus(message, false);
  }
}

function setStatus(message, error) {
  statusNode.textContent = message;
  statusNode.classList.toggle("warning", Boolean(error));
  lookupInput.setAttribute("aria-invalid", String(Boolean(error)));
}

function animateDashboard(className) {
  replayAnimation(profileContent, className);
}

function replayAnimation(element, className) {
  element.classList.remove(className);
  requestAnimationFrame(() => {
    element.classList.add(className);
    window.setTimeout(() => element.classList.remove(className), 700);
  });
}

function classTone(className) {
  const normalized = String(className || "").toLowerCase();
  if (normalized.includes("warlock")) return "warlock";
  if (normalized.includes("titan")) return "titan";
  if (normalized.includes("hunter")) return "hunter";
  return "guardian";
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-US");
}

function formatMinutes(minutes) {
  const hours = Math.floor(Number(minutes || 0) / 60);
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

const additiveActivityFields = [
  "raidClears",
  "storyMissions",
  "strikes",
  "nightfalls",
  "dungeons",
  "pveKills",
  "precisionKills",
  "pvpMatches",
  "pvpKills",
  "pvpDeaths",
  "trialsMatches",
  "ironBannerMatches",
  "gambitMatches"
];

function profileKey(profileOrMembership) {
  const account = profileOrMembership?.account || profileOrMembership || {};
  return `${Number(account.membershipType)}:${String(account.membershipId || "")}`;
}

function platformOptions(profiles) {
  const options = new Map();
  for (const profile of profiles || []) {
    const account = profile?.account;
    if (!account?.membershipId) continue;
    const key = profileKey(profile);
    options.set(key, {
      key,
      membershipType: Number(account.membershipType),
      membershipId: String(account.membershipId),
      membershipTypeName: account.membershipTypeName || "Destiny",
      displayName: account.displayName || "Guardian"
    });
  }
  return [...options.values()].sort((a, b) => a.membershipTypeName.localeCompare(b.membershipTypeName));
}

function resolveCrossSaveProfiles(loadedProfiles, knownMemberships) {
  const resolved = new Map((loadedProfiles || []).filter(Boolean).map((profile) => [profileKey(profile), profile]));
  const availableProfiles = [...resolved.values()];

  for (const membership of knownMemberships || []) {
    const key = profileKey(membership);
    const overrideType = Number(membership?.crossSaveOverride || 0);
    if (!membership?.membershipId || resolved.has(key) || overrideType <= 0) continue;

    const source = availableProfiles.find((profile) => Number(profile.account?.membershipType) === overrideType);
    if (!source) continue;

    const membershipType = Number(membership.membershipType);
    const membershipTypeName = membership.membershipTypeName || "Destiny";
    const dataMembershipTypeName = source.account?.membershipTypeName || "Destiny";
    resolved.set(key, {
      ...source,
      account: {
        ...source.account,
        membershipType,
        membershipTypeName,
        membershipId: String(membership.membershipId),
        displayName: membership.displayName || source.account?.displayName || "Guardian",
        crossSaveOverride: overrideType,
        isCrossSaveProjection: true,
        dataMembershipType: Number(source.account?.membershipType),
        dataMembershipId: String(source.account?.membershipId || ""),
        dataMembershipTypeName
      },
      warnings: uniqueBy([
        ...(source.warnings || []),
        `${membershipTypeName} is linked through Cross Save; Bungie reports its current character stats through ${dataMembershipTypeName}.`
      ], (warning) => warning),
      storage: {
        ...(source.storage || {}),
        persisted: false,
        reason: "cross_save_projection"
      }
    });
  }

  return [...resolved.values()];
}

function aggregateProfiles(inputProfiles) {
  const profiles = deduplicateCrossSaveProfiles(inputProfiles || []);
  if (!profiles.length) return null;

  const characters = uniqueBy(
    profiles.flatMap((profile) => profile.characters || []),
    (character) => String(character.id || "")
  ).sort((a, b) => dateValue(b.lastPlayed) - dateValue(a.lastPlayed));
  const collections = sumSection(profiles, "collections", ["visible", "acquired", "locked", "hidden"]);
  const records = sumSection(profiles, "records", ["visible", "completed", "redeemed"]);
  const craftables = sumSection(profiles, "craftables", ["visible", "unlocked"]);
  const metrics = sumSection(profiles, "metrics", ["tracked", "visible"]);
  const commendations = sumSection(profiles, "commendations", ["totalScore", "best"]);
  const activity = aggregateActivity(profiles);
  const exotics = aggregateExotics(profiles);
  const linkedProfiles = platformOptions(inputProfiles).map((option) => ({
    membershipType: option.membershipType,
    membershipTypeName: option.membershipTypeName,
    membershipId: option.membershipId,
    displayName: option.displayName,
    isPublic: true
  }));
  const timePlayedMinutes = characters.reduce((sumValue, character) => sumValue + numberValue(character.minutesPlayed), 0);
  const displayName = profiles.find((profile) => profile.account?.displayName)?.account.displayName || "Guardian";

  return {
    account: {
      membershipType: -1,
      membershipTypeName: "All platforms",
      membershipId: "overall",
      displayName,
      dateLastPlayed: latestDate(profiles.map((profile) => profile.account?.dateLastPlayed)),
      characterCount: characters.length
    },
    totals: {
      timePlayedMinutes,
      timePlayedLabel: formatMinutes(timePlayedMinutes),
      highestPower: characters.reduce((highest, character) => Math.max(highest, numberValue(character.light)), 0),
      triumphScore: sumProfiles(profiles, (profile) => profile.totals?.triumphScore),
      collectionsAcquired: collections.acquired,
      collectionsVisible: collections.visible,
      collectionPercent: percent(collections.acquired, collections.visible),
      recordsCompleted: records.completed,
      recordsVisible: records.visible,
      recordPercent: percent(records.completed, records.visible)
    },
    collections: { ...collections, percent: percent(collections.acquired, collections.visible) },
    records: { ...records, percent: percent(records.completed, records.visible) },
    craftables: { ...craftables, percent: percent(craftables.unlocked, craftables.visible) },
    metrics,
    commendations,
    progression: {},
    activity,
    characters,
    linkedProfiles,
    clan: profiles.find((profile) => profile.clan)?.clan || null,
    exotics,
    recentActivities: uniqueBy(
      profiles.flatMap((profile) => profile.recentActivities || []),
      (activityItem) => `${activityItem.period || ""}:${activityItem.mode || ""}:${activityItem.name || ""}`
    ).sort((a, b) => dateValue(b.period) - dateValue(a.period)).slice(0, 16),
    history: [],
    storage: {
      enabled: profiles.some((profile) => profile.storage?.enabled),
      persisted: false,
      reason: "combined_view"
    },
    warnings: uniqueBy(profiles.flatMap((profile) => profile.warnings || []), (warning) => warning),
    updatedAt: latestDate(profiles.map((profile) => profile.updatedAt)),
    scope: {
      type: "overall",
      profileCount: profiles.length,
      platformCount: linkedProfiles.length
    }
  };
}

function deduplicateCrossSaveProfiles(profiles) {
  const distinct = new Map();
  for (const profile of (profiles || []).filter(Boolean)) {
    const characterIds = (profile.characters || []).map((character) => String(character.id || "")).filter(Boolean).sort();
    const identity = characterIds.length ? `characters:${characterIds.join(",")}` : `account:${profileKey(profile)}`;
    const existing = distinct.get(identity);
    if (!existing || dateValue(profile.updatedAt) > dateValue(existing.updatedAt)) {
      distinct.set(identity, profile);
    }
  }
  return [...distinct.values()];
}

function aggregateActivity(profiles) {
  const totals = Object.fromEntries(additiveActivityFields.map((field) => [field, sumProfiles(profiles, (profile) => profile.activity?.[field])]));
  const fallbackKdWeight = sumProfiles(profiles, (profile) => profile.activity?.pvpMatches);
  const fallbackKd = fallbackKdWeight
    ? profiles.reduce((total, profile) => total + numberValue(profile.activity?.pvpKd) * numberValue(profile.activity?.pvpMatches), 0) / fallbackKdWeight
    : 0;
  const kd = totals.pvpDeaths ? totals.pvpKills / totals.pvpDeaths : fallbackKd;

  return {
    ...totals,
    pvpKd: Number(kd.toFixed(2)),
    breakdown: sumNamedEntries(profiles, "breakdown"),
    weapons: sumNamedEntries(profiles, "weapons").sort((a, b) => b.value - a.value).slice(0, 8)
  };
}

function aggregateExotics(profiles) {
  const ready = profiles.map((profile) => profile.exotics).filter((exotics) => exotics?.status === "ready");
  if (!ready.length) {
    return {
      status: "unavailable",
      acquired: null,
      total: null,
      percent: 0,
      label: "Unavailable",
      detail: "Public collection state was unavailable"
    };
  }
  const acquired = ready.reduce((total, exotics) => total + numberValue(exotics.acquired), 0);
  const total = ready.reduce((count, exotics) => count + numberValue(exotics.total), 0);
  return {
    status: "ready",
    acquired,
    total,
    percent: percent(acquired, total),
    label: `${acquired}/${total}`,
    detail: `${ready.length} profile${ready.length === 1 ? "" : "s"} combined`
  };
}

function sumNamedEntries(profiles, field) {
  const entries = new Map();
  for (const profile of profiles) {
    for (const item of profile.activity?.[field] || []) {
      const current = entries.get(item.label) || { label: item.label, value: 0, tone: item.tone };
      current.value += numberValue(item.value);
      if (!current.tone && item.tone) current.tone = item.tone;
      entries.set(item.label, current);
    }
  }
  return [...entries.values()];
}

function sumSection(profiles, section, fields) {
  return Object.fromEntries(fields.map((field) => [field, sumProfiles(profiles, (profile) => profile[section]?.[field])]));
}

function sumProfiles(profiles, pick) {
  return profiles.reduce((total, profile) => total + numberValue(pick(profile)), 0);
}

function uniqueBy(items, keyFor) {
  const values = new Map();
  for (const item of items) {
    const key = keyFor(item);
    if (key && !values.has(key)) values.set(key, item);
  }
  return [...values.values()];
}

function latestDate(values) {
  const timestamps = values.map(dateValue).filter((value) => value > 0);
  return timestamps.length ? new Date(Math.max(...timestamps)).toISOString() : null;
}

function dateValue(value) {
  const parsed = Date.parse(value || "");
  return Number.isFinite(parsed) ? parsed : 0;
}

function numberValue(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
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

export {
  aggregateProfiles,
  buildJourneyEvents,
  deduplicateCrossSaveProfiles,
  deriveCareerMilestones,
  platformOptions,
  profileKey,
  resolveCrossSaveProfiles
};
