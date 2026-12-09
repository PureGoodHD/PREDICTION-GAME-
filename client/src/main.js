import "./style.css";
import { HAND_CONFIG } from "./config.js";
import { classifyFeatures, extractFeatures, movementBetween } from "./features.js";
import {
  api,
  authGuest,
  clearSessionToken,
  eventsUrl,
  flushAnalytics,
  getMe,
  getPlayerId,
  getStoredItem,
  getSessionToken,
  loadCurrentSeason,
  loadLeaderboard as fetchLeaderboard,
  loadOracleQuestions,
  loginAccount,
  logoutAccount,
  submitOracleAnswer,
  registerAccount,
  removeStoredItem,
  setStoredItem,
  trackEvent,
  wakeBackend
} from "./api.js";
import { pickFallback } from "./fallback.js";
import { readWithFallback } from "./reading.js";
import { createGameMachine } from "./state-machine.js";
import { startCamera } from "./vision.js";
import { appMarkup } from "./template.js";
import { hashString, rarityFor, rarityForFortune, starString } from "./rarity.js";
import { mergeServerProgression } from "./server-progress.js";
import {
  ACHIEVEMENT_DEFS,
  LEVEL_UP_SHARDS,
  MAX_LEVEL,
  achievementProgress,
  actionReward,
  adjustFavor,
  applyQuestEvent,
  claimQuest,
  createDailyQuests,
  dailyReward,
  dayKey,
  favorBand,
  isYesterday,
  levelFromXp,
  nextRank,
  normalizeProfile,
  rankForLevel,
  readingReward,
  updateStreak
} from "./progression.js";
import { burst, clearFx, confetti, floatText, initFx, screenFlash } from "./fx.js";
import * as audio from "./audio.js";

const app = document.querySelector("#app");
app.innerHTML = appMarkup;

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const scanUi = {
  canvas: $("#landmark-canvas"),
  context: $("#landmark-canvas")?.getContext("2d") ?? null,
  countdown: $("#countdown"),
  countdownArc: $("#countdown-arc"),
  countdownRing: $("#countdown-ring"),
  scanner: $("#scanner"),
  signal: $("#signal-state"),
  stability: $("#stability-bar"),
  status: $("#scan-status"),
  statusDot: $("#status-dot"),
  video: $("#camera-video")
};
const consentKey = "hand-of-doom-consent";
const matureEnabledKey = "hand-of-doom-mature-enabled";
const maturePendingKey = "hand-of-doom-mature-pending";
const profileKey = "hand-of-doom-profile-v2";
const codexCacheKey = "hand-of-doom-codex-cache-v1";
const localFortunesKey = "hand-of-doom-local-fortunes-v1";
const soundKey = "hand-of-doom-sound";
const numberFormatter = new Intl.NumberFormat("en-US");
const game = createGameMachine();

const state = {
  screen: "home",
  current: null,
  lastFeatures: null,
  lastSource: "fate",
  camera: null,
  animationFrame: 0,
  sound: getStoredItem(soundKey) === "true",
  matureEnabled: getStoredItem(matureEnabledKey) === "true",
  maturePending: getStoredItem(maturePendingKey) === "true",
  matureConfirmed: false,
  accountExpired: false,
  accountMode: "login",
  profile: loadProfile(),
  codex: loadCachedCodex(),
  localFortunes: loadLocalFortunes(),
  codexFilter: "all",
  codexLoaded: false,
  readingToken: 0,
  ritualTimer: 0,
  readingInFlight: false,
  rated: false,
  dailyLoading: false,
  oracleLine: null,
  oracleQuestions: [],
  oracleCursor: 0,
  oracleQuestion: null,
  oracleAnswer: null,
  oracleAnswered: false,
  oracleAnsweredIds: new Set(),
  oracleLoading: false,
  oracleAnswerError: "",
  sharedKey: null,
  account: null,
  accountLoading: false,
  feedbackLoading: false,
  visualTimers: [],
  leaderboard: null,
  leaderboardBoard: "xp",
  leaderboardLoading: false,
  season: null,
  oracleEvents: null,
  lastOmenKey: null,
  lastHud: {}
};

const RITUAL_MESSAGES = [
  "Shuffling the deck of consequences…",
  "Consulting the thumb union…",
  "Aligning Mercury with your snack schedule…",
  "Cross-checking your palm against the group chat…",
  "Asking the stars to be less cryptic…",
  "Filing the paperwork with the cosmos…",
  "Warming up the dramatic lighting…",
  "Ignoring three very obvious warnings…"
];

const SCAN_LABELS = {
  searching: "SEARCHING",
  found: "HAND FOUND",
  locked: "TRACKING",
  unstable: "UNSTABLE",
  error: "OFFLINE"
};

const ORACLE_QUIPS = {
  accept: [
    "A wise choice. The oracle will remember this for at least four minutes.",
    "Accepted. The cosmos has stamped the form with a tiny golden thumb.",
    "You have surrendered to fate. Fate is pretending to be surprised."
  ],
  argue: [
    "Objection logged. The oracle has moved it to the pile marked 'adorable'.",
    "The stars have received your complaint and are drafting a sigh.",
    "Your argument has been filed under 'bold, but no'."
  ],
  reroll: [
    "A reroll. The oracle is pretending it did not rehearse the first one.",
    "New fate, same hand. The deck is shuffling judgmentally.",
    "You rejected a prophecy. It has told the other prophecies."
  ]
};

function loadProfile() {
  try {
    const raw = getStoredItem(profileKey);
    return normalizeProfile(raw ? JSON.parse(raw) : null);
  } catch {
    return normalizeProfile(null);
  }
}

function saveProfile() {
  try {
    setStoredItem(profileKey, JSON.stringify(state.profile));
  } catch {}
}

function renderProgressionSurfaces() {
  renderHud();
  renderHome();
  renderQuests();
  renderAchievements();
  renderRankCard();
  renderDaily();
}

function applyServerProgression(progression, { render = true } = {}) {
  if (!progression || typeof progression !== "object") return false;
  state.profile = mergeServerProgression(state.profile, progression);
  saveProfile();
  if (render) renderProgressionSurfaces();
  return true;
}

function readStoredArray(key, limit = 500) {
  try {
    const parsed = JSON.parse(getStoredItem(key) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter(item => item && typeof item === "object").slice(0, limit)
      : [];
  } catch {
    return [];
  }
}

function loadCachedCodex() {
  return readStoredArray(codexCacheKey, 1000);
}

function loadLocalFortunes() {
  return readStoredArray(localFortunesKey, 200);
}

function saveLocalFortunes() {
  try {
    setStoredItem(localFortunesKey, JSON.stringify(state.localFortunes.slice(-200)));
  } catch {}
}

function rememberLocalFortune(fortune) {
  if (!fortune || fortune.id === undefined || fortune.id === null) return;
  const id = String(fortune.id);
  if (state.localFortunes.some(item => String(item.id) === id)) return;
  state.localFortunes = [...state.localFortunes, fortune].slice(-200);
  state.codexLoaded = true;
  saveLocalFortunes();
}

function mergeCodex(...lists) {
  const merged = new Map();
  for (const list of lists) {
    for (const fortune of Array.isArray(list) ? list : []) {
      if (!fortune || fortune.id === undefined || fortune.id === null) continue;
      merged.set(String(fortune.id), fortune);
    }
  }
  return [...merged.values()];
}

function cacheCodex(fortunes) {
  try {
    setStoredItem(codexCacheKey, JSON.stringify(fortunes.slice(0, 1000)));
  } catch {}
}

function ensureDailyState() {
  const today = dayKey();
  if (state.profile.questDate !== today || state.profile.quests.length !== 3) {
    state.profile.questDate = today;
    state.profile.quests = createDailyQuests(today);
    saveProfile();
  }
}

function formatNumber(value) {
  return numberFormatter.format(Math.max(0, Math.round(Number(value) || 0)));
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function cancelVisualEffects() {
  for (const timer of state.visualTimers) clearTimeout(timer);
  state.visualTimers = [];
  clearFx();
}

function focusScreenHeading(name) {
  const heading = $$(".screen").find(screen => screen.dataset.screen === name)?.querySelector("h1");
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

function scheduleVisualEffect(callback, delay) {
  state.visualTimers.push(setTimeout(callback, delay));
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function bump(element) {
  if (!element?.animate || prefersReducedMotion()) return;
  element.getAnimations().forEach(animation => animation.cancel());
  element.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(1.12)", offset: 0.42 },
      { transform: "scale(1)" }
    ],
    { duration: 420, easing: "cubic-bezier(.2, .8, .2, 1)" }
  );
}

function setStat(element, value) {
  if (!element) return;
  const text = formatNumber(value);
  if (element.textContent !== text) {
    element.textContent = text;
    bump(element);
  }
}

function toast({ icon = "✦", title = "", message = "", tone = "default", duration = 4200 } = {}) {
  const container = $("#toasts");
  if (!container) return null;
  const element = createElement("article", `toast toast-${tone}`);
  element.append(createElement("span", "toast-icon", icon));
  const copy = createElement("div", "toast-copy");
  copy.append(createElement("strong", "", title), createElement("p", "", message));
  const close = createElement("button", "toast-close", "×");
  close.type = "button";
  close.setAttribute("aria-label", "Dismiss notification");
  const dismiss = () => {
    element.classList.add("leaving");
    setTimeout(() => element.remove(), 260);
  };
  close.addEventListener("click", dismiss);
  element.append(copy, close);
  container.append(element);
  while (container.children.length > 4) container.firstElementChild.remove();
  setTimeout(dismiss, duration);
  return element;
}

function setStatus(message = "") {
  const status = $("#global-status");
  if (status) status.textContent = message;
}

function setOfflineNote(show) {
  const note = $("#offline-note");
  if (note) note.hidden = !show;
}

function updateSoundButton() {
  const toggle = $("#sound-toggle");
  if (toggle) {
    toggle.setAttribute("aria-pressed", String(state.sound));
    toggle.classList.toggle("is-on", state.sound);
  }
  const icon = $("#sound-icon");
  if (icon) icon.textContent = state.sound ? "♪" : "♪";
  const label = $("#sound-label");
  if (label) label.textContent = state.sound ? "Sound on" : "Sound off";
  const settingsButton = $("#settings-sound");
  if (settingsButton) settingsButton.textContent = state.sound ? "Turn sound off" : "Turn sound on";
}

function setSound(enabled, { persist = true, silent = false } = {}) {
  state.sound = Boolean(enabled);
  audio.setSoundEnabled(state.sound);
  if (persist) {
    try {
      setStoredItem(soundKey, String(state.sound));
    } catch {}
  }
  updateSoundButton();
  if (!silent && state.sound) {
    audio.play("golden");
    toast({ icon: "♪", title: "Sound on", message: "The oracle has warmed up its tiny synth.", tone: "cool" });
  }
}

function addXp(amount) {
  const gain = Math.max(0, Math.round(Number(amount) || 0));
  if (!gain) return levelFromXp(state.profile.xp);
  const before = levelFromXp(state.profile.xp);
  state.profile.xp += gain;
  const after = levelFromXp(state.profile.xp);
  if (after.level > before.level) {
    const gained = (after.level - before.level) * LEVEL_UP_SHARDS;
    state.profile.shards += gained;
    const rank = rankForLevel(after.level);
    audio.play("levelUp");
    confetti({ count: 70 + (after.level - before.level) * 30 });
    toast({
      icon: rank.sigil,
      title: `Level ${after.level}: ${rank.name}`,
      message: `+${gained} fate shards. ${rank.blurb}`,
      tone: "gold",
      duration: 5600
    });
    screenFlash("rgba(255, 209, 102, 0.18)");
  }
  return after;
}

function changeFavor(delta) {
  state.profile.favor = adjustFavor(state.profile.favor, delta);
  const band = favorBand(state.profile.favor);
  state.oracleLine = pick(band.lines);
  saveProfile();
  renderFavor();
  renderHud();
}

function renderHud() {
  const profile = state.profile;
  const level = levelFromXp(profile.xp);
  const rank = rankForLevel(level.level);
  const ring = $("#hud-level-ring");
  if (ring) {
    ring.style.setProperty("--progress", `${level.percent}%`);
    ring.title = level.level >= MAX_LEVEL
      ? `${formatNumber(profile.xp)} XP · maximum rank`
      : `${formatNumber(level.into)} / ${formatNumber(level.needed)} XP to level ${level.level + 1}`;
  }
  const levelNumber = $("#hud-level-number");
  if (levelNumber) levelNumber.textContent = String(level.level);
  const rankLabel = $("#hud-rank");
  if (rankLabel) rankLabel.textContent = rank.name;
  const xpBar = $("#hud-xp-bar");
  if (xpBar) xpBar.style.width = `${level.percent}%`;
  setStat($("#hud-streak"), profile.streak);
  setStat($("#hud-shards"), profile.shards);
  const favorBar = $("#hud-favor-bar");
  if (favorBar) favorBar.style.width = `${profile.favor}%`;
  const favorValue = $("#hud-favor-value");
  if (favorValue) favorValue.textContent = String(profile.favor);
}

function renderFavor() {
  const profile = state.profile;
  const band = favorBand(profile.favor);
  if (!state.oracleLine) state.oracleLine = pick(band.lines);
  const label = $("#favor-label");
  if (label) label.textContent = band.label;
  const bar = $("#favor-bar");
  if (bar) bar.style.width = `${profile.favor}%`;
  const value = $("#favor-value");
  if (value) value.textContent = String(profile.favor);
  const line = $("#oracle-line");
  if (line) line.textContent = state.oracleLine;
  const panel = $("#oracle-panel");
  if (panel) panel.dataset.band = band.id;
  const hudBar = $("#hud-favor-bar");
  if (hudBar) hudBar.style.width = `${profile.favor}%`;
  const hudValue = $("#hud-favor-value");
  if (hudValue) hudValue.textContent = String(profile.favor);
}

function renderHome() {
  const profile = state.profile;
  const level = levelFromXp(profile.xp);
  setStat($("#stat-level"), level.level);
  setStat($("#stat-readings"), profile.stats.readings);
  setStat($("#stat-codex"), collectedCount());
  setStat($("#stat-streak"), profile.dailyStreak);
  const claimed = profile.dailyClaimedDate === dayKey();
  const dailyKicker = $("#home-daily-kicker");
  if (dailyKicker) dailyKicker.textContent = claimed ? "Claimed today" : "Once a day";
  const dailyCopy = $("#home-daily-copy");
  if (dailyCopy) {
    dailyCopy.textContent = claimed
      ? `${profile.dailyStreak}-day streak. The calendar is rattled.`
      : "A fresh, deeply unverified forecast.";
  }
  const codexCount = $("#home-codex-count");
  if (codexCount) {
    const count = collectedCount();
    codexCount.textContent = `${formatNumber(count)} ${count === 1 ? "card" : "cards"} collected`;
  }
  const achievementCount = $("#home-achievement-count");
  if (achievementCount) {
    achievementCount.textContent = `${earnedAchievementIds().size}/${ACHIEVEMENT_DEFS.length} unlocked`;
  }
  renderQuests();
  renderFavor();
}

function renderQuests() {
  const list = $("#quest-list");
  if (!list) return;
  list.replaceChildren();
  for (const quest of state.profile.quests) {
    const done = quest.progress >= quest.target;
    const item = createElement("article", `quest${done ? " complete" : ""}${quest.claimed ? " claimed" : ""}`);
    item.append(createElement("span", "quest-icon", quest.icon));
    const copy = createElement("div", "quest-copy");
    copy.append(createElement("strong", "", quest.title), createElement("p", "", quest.blurb));
    const progress = createElement("div", "quest-progress");
    const track = createElement("span", "quest-track");
    const fill = createElement("i");
    fill.style.width = `${Math.min(100, Math.round((quest.progress / quest.target) * 100))}%`;
    track.append(fill);
    progress.append(track, createElement("span", "quest-meta", `${quest.progress}/${quest.target}`));
    copy.append(progress);
    item.append(copy);
    if (quest.claimed) {
      item.append(createElement("span", "quest-badge", "Claimed"));
    } else if (done) {
      const button = createElement("button", "quest-claim", "Claim");
      button.type = "button";
      button.dataset.claim = quest.id;
      button.title = `Claim ${quest.xp} XP and ${quest.shards} shards`;
      item.append(button);
    } else {
      item.append(createElement("span", "quest-reward", `+${quest.xp} XP`));
    }
    list.append(item);
  }
  const reset = $("#quest-reset");
  if (reset) {
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    const minutes = Math.max(0, Math.round((midnight.getTime() - now.getTime()) / 60000));
    reset.textContent = `Resets in ${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  }
}

function claimQuestById(id, button) {
  const result = claimQuest(state.profile.quests, id);
  if (!result) return;
  state.profile.quests = result.quests;
  addXp(result.reward.xp);
  state.profile.shards += result.reward.shards;
  saveProfile();
  renderHud();
  renderQuests();
  renderHome();
  renderAchievements();
  audio.play("quest");
  audio.play("coin");
  if (button) {
    const rect = button.getBoundingClientRect();
    burst({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, count: 26 });
    floatText(`+${result.reward.xp} XP`, { x: rect.left + rect.width / 2, y: rect.top, color: "#ffd166" });
  }
  toast({
    icon: result.reward.icon,
    title: "Contract complete",
    message: `${result.reward.title} paid out ${result.reward.xp} XP and ${result.reward.shards} shards.`,
    tone: "gold"
  });
  trackEvent("quest_claimed", { questId: id, xp: result.reward.xp, shards: result.reward.shards });
  void api(`/players/me/progress/quests/${encodeURIComponent(id)}/claim`, { method: "POST" })
    .then(response => applyServerProgression(response?.progression))
    .catch(() => {});
}

function applyQuestEventToProfile(event, amount = 1) {
  const result = applyQuestEvent(state.profile.quests, event, amount);
  state.profile.quests = result.quests;
  saveProfile();
  renderQuests();
}

function achievementStats() {
  return {
    readings: state.profile.stats.readings,
    argues: state.profile.stats.argues,
    accepts: state.profile.stats.accepts,
    rerolls: state.profile.stats.rerolls,
    camera: state.profile.stats.camera,
    daily: state.profile.stats.daily,
    dailyStreak: state.profile.dailyStreak,
    collected: state.profile.stats.collected,
    goldenRerolls: state.profile.stats.goldenRerolls ?? 0,
    shares: state.profile.stats.shares ?? 0,
    level: levelFromXp(state.profile.xp).level,
    categories: state.profile.stats.categories
  };
}

function earnedAchievementIds() {
  const earnedSet = new Set(state.profile.earnedAchievements);
  const stats = achievementStats();
  return new Set(ACHIEVEMENT_DEFS
    .filter(definition => earnedSet.has(definition.id) || achievementProgress(definition, stats).done)
    .map(definition => definition.id));
}

function renderRankCard() {
  const profile = state.profile;
  const level = levelFromXp(profile.xp);
  const rank = rankForLevel(level.level);
  const next = nextRank(level.level);
  const medallion = $("#rank-medallion");
  if (medallion) medallion.textContent = rank.sigil;
  const name = $("#rank-name");
  if (name) name.textContent = rank.name;
  const nextLabel = $("#rank-next");
  if (nextLabel) {
    nextLabel.textContent = next
      ? `${formatNumber(Math.max(0, level.needed - level.into))} XP to ${next.name} at level ${next.level}.`
      : "Maximum rank. The cosmos has run out of titles.";
  }
  const xpBar = $("#rank-xp-bar");
  if (xpBar) xpBar.style.width = `${level.percent}%`;
  const xpCopy = $("#rank-xp-copy");
  if (xpCopy) {
    xpCopy.textContent = level.level >= MAX_LEVEL
      ? `${formatNumber(profile.xp)} XP · maximum rank`
      : `${formatNumber(level.into)} / ${formatNumber(level.needed)} XP`;
  }
  const readings = $("#rank-readings");
  if (readings) readings.textContent = formatNumber(profile.stats.readings);
  const collected = $("#rank-collected");
  if (collected) collected.textContent = formatNumber(collectedCount());
  const streak = $("#rank-streak");
  if (streak) streak.textContent = formatNumber(profile.dailyStreak);
}

function renderAchievements() {
  renderRankCard();
  const earnedSet = new Set(state.profile.earnedAchievements);
  const stats = achievementStats();
  const list = $("#achievement-list");
  if (!list) return;
  list.replaceChildren();
  let unlocked = 0;
  for (const definition of ACHIEVEMENT_DEFS) {
    const progress = achievementProgress(definition, stats);
    const earned = earnedSet.has(definition.id) || progress.done;
    if (earned) unlocked += 1;
    const item = createElement("article", `achievement ${earned ? "earned" : "locked"}`);
    item.append(createElement("span", "achievement-icon", definition.icon));
    const copy = createElement("div", "achievement-copy");
    copy.append(createElement("strong", "", definition.name), createElement("p", "", definition.description));
    const bar = createElement("div", "achievement-progress");
    const track = createElement("span", "quest-track");
    const fill = createElement("i");
    fill.style.width = `${earned ? 100 : progress.percent}%`;
    track.append(fill);
    bar.append(track, createElement("span", "quest-meta", earned ? "Earned" : `${progress.current}/${progress.target}`));
    copy.append(bar);
    item.append(copy);
    if (earned) item.append(createElement("span", "achievement-state", "Earned"));
    list.append(item);
  }
  const summary = $("#progress-summary");
  if (summary) {
    summary.textContent = `${unlocked} of ${ACHIEVEMENT_DEFS.length} achievements · ${formatNumber(state.profile.xp)} XP · ${formatNumber(state.profile.shards)} shards`;
  }
}

function visibleCodex() {
  return mergeCodex(state.codex, state.localFortunes)
    .filter(fortune => !fortune.mature || state.matureEnabled);
}

function collectedCount() {
  return Math.max(
    state.profile.stats.collected,
    state.codexLoaded ? visibleCodex().length : 0
  );
}

function renderCodex() {
  const filters = $("#codex-filters");
  if (filters && !filters.children.length) {
    const categories = ["all", "favorites", "wide", "thumb", "fist", "small", "balanced"];
    for (const category of categories) {
      const button = createElement("button", `filter-chip${category === state.codexFilter ? " active" : ""}`, category === "all" ? "All" : category);
      button.type = "button";
      button.dataset.filter = category;
      if (category === "favorites") button.textContent = "Saved";
      filters.append(button);
    }
  }
  $$("#codex-filters .filter-chip").forEach(button => {
    button.classList.toggle("active", button.dataset.filter === state.codexFilter);
  });
  const list = $("#codex-list");
  if (!list) return;
  const openFortunes = new Set(
    [...list.querySelectorAll("details[open]")].map(item => item.dataset.fortuneId)
  );
  if (!state.codexLoaded) {
    list.replaceChildren(createElement("p", "empty-state", "Opening the codex…"));
    return;
  }
  const codex = visibleCodex();
  const covered = new Set(codex.map(fortune => fortune.category)).size;
  const count = $("#codex-count");
  if (count) count.textContent = formatNumber(codex.length);
  const types = $("#codex-types");
  if (types) types.textContent = `${covered}/5 hand types`;
  const progress = $("#codex-progress-bar");
  if (progress) progress.style.width = `${(covered / 5) * 100}%`;
  if (!codex.length) {
    const empty = createElement("div", "empty-state rich");
    empty.append(
      createElement("span", "empty-icon", "▤"),
      createElement("strong", "", "No fortunes collected yet."),
      createElement("p", "", "The empty shelf is judging you quietly. Get a reading and start the collection.")
    );
    const button = createElement("button", "button secondary", "Get a reading");
    button.type = "button";
    button.dataset.screen = "home";
    empty.append(button);
    list.replaceChildren(empty);
    return;
  }
  const filtered = state.codexFilter === "all"
    ? codex
    : state.codexFilter === "favorites"
      ? codex.filter(fortune => fortune.favorited)
      : codex.filter(fortune => fortune.category === state.codexFilter);
  list.replaceChildren();
  if (!filtered.length) {
    list.append(createElement("p", "empty-state", state.codexFilter === "favorites"
      ? "No saved fortunes yet."
      : "No cards in this hand type yet."));
    return;
  }
  for (const fortune of filtered) {
    const tier = rarityForFortune(fortune);
    const item = document.createElement("details");
    item.className = `collection-item rarity-${tier.id}`;
    item.dataset.fortuneId = String(fortune.id);
    item.open = openFortunes.has(String(fortune.id));
    item.style.setProperty("--rarity", tier.color);
    const summary = document.createElement("summary");
    const top = createElement("span", "collection-top");
    top.append(
      createElement("span", "category-pill", fortune.category),
      createElement("span", `rarity-pill rarity-${tier.id}`, starString(tier, { empty: false }))
    );
    if (fortune.mature) top.append(createElement("span", "badge mature-badge", "18+"));
    summary.append(top, createElement("span", "collection-opening", fortune.opening));
    item.append(summary);
    const content = createElement("div", "collection-content");
    appendFortune(content, fortune, { compact: true, rarity: tier });
    const favorite = createElement("button", "button secondary favorite-toggle", fortune.favorited ? "Saved" : "Save fortune");
    favorite.type = "button";
    favorite.dataset.favoriteId = String(fortune.id);
    favorite.setAttribute("aria-pressed", String(Boolean(fortune.favorited)));
    favorite.disabled = !/^\d+$/.test(String(fortune.id));
    content.append(favorite);
    item.append(content);
    list.append(item);
  }
}

async function toggleCodexFavorite(button) {
  const id = button.dataset.favoriteId;
  if (!/^\d+$/.test(id ?? "")) return;
  const previousLabel = button.textContent;
  button.disabled = true;
  button.textContent = "Saving…";
  button.setAttribute("aria-busy", "true");
  try {
    const result = await api("/players/me/favorites/" + encodeURIComponent(id), { method: "POST" });
    const fortune = state.codex.find(item => String(item.id) === id);
    if (fortune) fortune.favorited = Boolean(result.favorited);
    cacheCodex(state.codex);
    renderCodex();
    setStatus(result.favorited ? "Fortune saved." : "Fortune removed from saved.");
  } catch {
    button.disabled = false;
    button.textContent = previousLabel;
    button.removeAttribute("aria-busy");
    setStatus("Saved fortunes are unavailable while offline.");
  }
}

function renderDaily() {
  const profile = state.profile;
  const today = dayKey();
  const claimed = profile.dailyClaimedDate === today;
  const flames = $("#daily-flames");
  if (flames) {
    flames.replaceChildren();
    const lit = Math.min(7, profile.dailyStreak);
    for (let index = 0; index < 7; index += 1) {
      flames.append(createElement("span", `flame${index < lit ? " lit" : ""}`, "🔥"));
    }
    if (profile.dailyStreak > 7) flames.append(createElement("span", "flame-more", `×${profile.dailyStreak}`));
  }
  const copy = $("#daily-streak-copy");
  if (copy) {
    copy.textContent = profile.dailyStreak > 0
      ? `${profile.dailyStreak}-day streak.`
      : "Your daily streak starts after your first claim.";
  }
  const preview = $("#daily-reward-preview");
  if (preview) {
    const nextStreak = isYesterday(profile.dailyClaimedDate, today) ? profile.dailyStreak + 1 : 1;
    const reward = claimed ? dailyReward(profile.dailyStreak) : dailyReward(nextStreak);
    preview.textContent = claimed
      ? `Today's payout: +${reward.xp} XP and +${reward.shards} shards.`
      : `Next payout: +${reward.xp} XP and +${reward.shards} shards.`;
  }
  const button = $("#claim-daily");
  if (button) {
    button.disabled = state.dailyLoading;
    button.textContent = state.dailyLoading ? "Drawing the card…" : claimed ? "View today's omen" : "Reveal today's omen";
  }
  const empty = $("#daily-empty");
  if (empty) empty.hidden = Boolean($("#daily-result")?.children.length);
}

function appendFortune(container, fortune, { compact = false, rarity = null } = {}) {
  if (!container) return null;
  const tier = rarity ?? rarityForFortune(fortune);
  container.replaceChildren();
  const article = createElement("article", `fortune-card${compact ? " compact" : ""} rarity-${tier.id}`);
  article.style.setProperty("--rarity", tier.color);
  const header = createElement("div", "fortune-card-heading");
  header.append(
    createElement("span", "category-pill", fortune.category),
    createElement("span", `rarity-pill rarity-${tier.id}`, `${starString(tier, { empty: false })} ${tier.name}`)
  );
  if (fortune.mature) header.append(createElement("span", "badge mature-badge", "18+"));
  article.append(header);
  article.append(createElement("p", "fortune-opening", fortune.opening));
  const list = createElement("ul", "finger-lines");
  for (const [finger, line] of Object.entries(fortune.fingerLines ?? {})) {
    const item = document.createElement("li");
    item.append(createElement("span", "finger-name", finger), createElement("span", "finger-text", line));
    list.append(item);
  }
  article.append(list, createElement("p", "fortune-closing", fortune.closing));
  const footer = createElement("div", "fortune-footer");
  footer.append(
    createElement("span", "card-serial", `CARD ${hashString(`${fortune.id}:${fortune.opening}`).toString(36).toUpperCase().slice(0, 6)}`),
    createElement("span", "card-rarity", `${tier.name} · ${tier.stars}/5`)
  );
  article.append(footer);
  container.append(article);
  return article;
}

function displayReading(reading, { source = "scan", minRarity = null } = {}) {
  cancelVisualEffects();
  const fortune = reading.fortune;
  const tier = reading.rarity?.id
    ? reading.rarity
    : rarityFor(`${reading.readingId ?? `offline:${fortune.id}`}:${fortune.opening}:${fortune.closing}`, { minTier: minRarity });
  reading.rarity = tier;
  state.current = reading;
  state.rated = false;
  state.oracleAnswer = null;
  state.oracleAnswered = false;
  state.oracleAnswerError = "";
  if (reading?.Answer?.answer) {
    state.oracleAnswer = String(reading.Answer.answer);
    state.oracleAnsweredIds.add(String(reading.Answer.questionId));
    state.oracleAnswered = true;
  }
  if (reading.online === false) rememberLocalFortune(fortune);
  const seenKey = reading.readingId ? `server:${fortune.id}` : `local:${fortune.id}`;
  const localIsNew = !state.profile.seen.includes(seenKey);
  const isNew = reading.rewards?.isNew ?? localIsNew;
  if (localIsNew) state.profile.seen.push(seenKey);
  const streakUpdate = updateStreak({ streak: state.profile.streak, lastDate: state.profile.lastReadDate }, dayKey());
  state.profile.streak = streakUpdate.streak;
  state.profile.lastReadDate = streakUpdate.lastDate;
  const localReward = readingReward({ rarityXp: tier.xp, rarityShards: tier.shards, isNew, streak: state.profile.streak, source });
  const reward = reading.rewards
    ? { xp: Math.max(0, Number(reading.rewards.xp) || 0), shards: Math.max(0, Number(reading.rewards.shards) || 0) }
    : localReward;
  state.profile.stats.readings += 1;
  if (source === "camera") state.profile.stats.camera += 1;
  state.profile.stats.categories[fortune.category] = (state.profile.stats.categories[fortune.category] ?? 0) + 1;
  if (isNew) {
    state.profile.stats.newFortunes += 1;
    state.profile.stats.collected += 1;
  }
  addXp(reward.xp);
  state.profile.shards += reward.shards;
  applyQuestEventToProfile("reading", 1);
  if (source === "camera") applyQuestEventToProfile("camera", 1);
  if (isNew) applyQuestEventToProfile("newFortune", 1);
  applyServerProgression(reading.progression, { render: false });
  saveProfile();
  renderHud();
  renderHome();
  renderQuests();
  renderAchievements();

  const band = favorBand(state.profile.favor);
  const offline = reading.online === false;
  $("#reveal-mood").textContent = `The oracle is ${band.label.toLowerCase()} about this one.`;
  $("#mature-badge").hidden = !fortune.mature;
  $("#share-reading").textContent = fortune.mature ? "Make an 18+ share card" : "Make a share card";
  $("#reveal-rarity").textContent = tier.name;
  $("#reveal-rarity").className = `rarity-badge rarity-${tier.id}`;
  $("#reveal-rarity-name").textContent = `${tier.name} ${tier.stars >= 4 ? "fortune" : "find"}`;
  $("#reveal-stars").textContent = starString(tier);
  $("#reveal-stars").style.color = tier.color;
  $("#reveal-xp").textContent = `+${reward.xp}`;
  $("#reveal-shards").textContent = `+${reward.shards}`;
  $("#reveal-streak").textContent = String(state.profile.streak);
  $("#reveal-new").hidden = !isNew;
  const notes = [];
  if (isNew) notes.push("New discovery +12 XP");
  if (source === "camera") notes.push("Camera bonus +8 XP");
  if (tier.xp) notes.push(`${tier.name} bonus +${tier.xp} XP`);
  if (state.profile.streak > 1) notes.push(`${state.profile.streak}-day streak bonus`);
  if (minRarity) notes.push("Golden reroll: Rare or better");
  $("#reveal-reward-note").textContent = notes.length ? notes.join(" · ") : "The oracle has paid you in exposure. And XP.";
  const aura = $("#card-aura");
  if (aura) {
    aura.className = `card-aura rarity-${tier.id}`;
    aura.style.setProperty("--rarity", tier.color);
  }
  const article = appendFortune($("#fortune-card"), fortune, { rarity: tier });
  if (article) article.classList.add("flip-in");
  renderOracleAnswer();
  updateRevealActions();
  $("#reading-offline-note").hidden = !(state.matureEnabled && offline);
  setOfflineNote(state.matureEnabled && offline);
  showScreen("reveal");
  audio.play("flip");
  scheduleVisualEffect(() => audio.play("reveal", { stars: tier.stars }), 110);
  scheduleVisualEffect(() => {
    const stage = $(".card-stage");
    const rect = stage?.getBoundingClientRect();
    if (rect) {
      burst({
        x: rect.left + rect.width / 2,
        y: rect.top + Math.min(rect.height / 2, 320),
        count: 34 + tier.stars * 8,
        colors: [tier.color, "#ffd166", "#ff7a59", "#b48cff"]
      });
      floatText(`+${reward.xp} XP`, { x: rect.left + rect.width / 2, y: rect.top + 80, color: tier.color });
    }
  }, 260);
  if (tier.stars >= 4) scheduleVisualEffect(() => confetti({ count: tier.stars === 5 ? 160 : 100 }), 380);
  if (tier.stars === 5) scheduleVisualEffect(() => screenFlash("rgba(255, 209, 102, 0.3)"), 300);
  setTimeout(() => void syncAchievements(), 700);
}

async function getReading(features, { source = "fate", minRarity = null, golden = false } = {}) {
  if (state.readingInFlight) return;
  state.readingInFlight = true;
  try {
    state.lastFeatures = features;
    state.lastSource = source;
    ensureDailyState();
    if (game.state === "revealed") game.send("RATE");
    if (game.state === "rated") game.send("REROLL");
    if (game.state === "idle") game.send("NO_CAMERA");
    showScreen("reading");
    startRitual();
    trackEvent("reading_started", { source, golden });
    const token = ++state.readingToken;
    const started = performance.now();
    const result = await readWithFallback(async handFeatures => {
      await syncMatureSetting();
      return api("/readings", { method: "POST", body: { features: handFeatures, source, golden } });
    }, features, state.matureEnabled);
    await wait(Math.max(0, 600 - (performance.now() - started)));
    if (token !== state.readingToken) return;
    stopRitual();
    if (result.showOfflineNote) setOfflineNote(true);
    if (game.state === "reading") game.send("READING_COMPLETE");
    state.online = result.online;
    trackEvent("reading_revealed", {
      source,
      online: result.online,
      rarity: result.reading?.rarity?.id ?? null
    });
    if (result.online) {
      await prepareOracleQuestion();
    }
    else {
      state.oracleQuestion = null;
    }
    displayReading({ ...result.reading, online: result.online }, { source, minRarity });
  } finally {
    state.readingInFlight = false;
  }
}

function startRitual() {
  stopRitual();
  const messages = [...RITUAL_MESSAGES];
  for (let index = messages.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [messages[index], messages[swap]] = [messages[swap], messages[index]];
  }
  let cursor = 0;
  const message = $("#ritual-message");
  if (message) message.textContent = messages[0];
  state.ritualTimer = setInterval(() => {
    cursor = (cursor + 1) % messages.length;
    const target = $("#ritual-message");
    if (!target) return;
    target.textContent = messages[cursor];
    if (!prefersReducedMotion() && target.animate) {
      target.animate(
        [{ opacity: 0.55, transform: "translateY(5px)" }, { opacity: 1, transform: "translateY(0)" }],
        { duration: 240, easing: "cubic-bezier(.2, .8, .2, 1)" }
      );
    }
  }, 1600);
  audio.play("whoosh");
}

function stopRitual() {
  if (state.ritualTimer) clearInterval(state.ritualTimer);
  state.ritualTimer = 0;
}

function renderOracleAnswer() {
  const panel = $("#oracle-answer");
  const question = state.oracleQuestion;
  const input = $("#oracle-answer-input");
  const status = $("#oracle-answer-status");
  const submit = $("#oracle-submit-answer");
  if (!panel) return;
  if (!question) {
    panel.hidden = true;
    return;
  }
  panel.hidden = false;
  const text = $("#oracle-question-text");
  if (text) text.textContent = question.text;
  const category = $("#oracle-question-category");
  if (category) category.textContent = `Filed under ${question.category ?? "fate"} · the oracle keeps its own records`;
  if (state.oracleAnswered) {
    if (input) input.disabled = true;
    if (submit) submit.hidden = true;
    if (status) status.textContent = `Recorded. The oracle will weigh: "${state.oracleAnswer}".`;
    updateRevealActions();
    return;
  }
  if (input) input.disabled = false;
  if (input && input.value !== (state.oracleAnswer ?? "")) input.value = state.oracleAnswer ?? "";
  if (submit) {
    submit.hidden = false;
    submit.disabled = state.oracleLoading || !(input?.value ?? "").trim();
  }
  if (status) status.textContent = state.oracleAnswerError;
}

async function prepareOracleQuestion() {
  try {
    if (state.oracleQuestions.length === 0) {
      const result = await loadOracleQuestions({ limit: 12 });
      state.oracleQuestions = Array.isArray(result?.items)
        ? result.items.filter(item => item && Number.isFinite(Number(item.id))).slice(0, 12)
        : [];
    }
    const list = state.oracleQuestions;
    let question = null;
    if (list.length > 0) {
      const answered = state.oracleAnsweredIds;
      const start = state.oracleCursor % list.length;
      for (let offset = 0; offset < list.length; offset += 1) {
        const candidate = list[(start + offset) % list.length];
        if (!answered.has(String(candidate.id))) {
          question = candidate;
          state.oracleCursor = (start + offset + 1) % list.length;
          break;
        }
      }
      if (!question) state.oracleCursor = 0;
    }
    state.oracleQuestion = question;
    return question;
  } catch {
    state.oracleQuestion = null;
    return null;
  }
}

async function handleOracleAnswerSubmit() {
  const question = state.oracleQuestion;
  if (!question || state.oracleLoading) return;
  const input = $("#oracle-answer-input");
  const answer = (input?.value ?? state.oracleAnswer ?? "").trim();
  if (!answer) {
    setStatus("The oracle wants a real answer before it reads your future.");
    return;
  }
  state.oracleLoading = true;
  setStatus("Sending your answer to the oracle…");
  try {
    const result = await submitOracleAnswer({ questionId: question.id, answer });
    state.oracleAnswer = String(result?.answer ?? answer);
    state.oracleAnsweredIds.add(String(question.id));
    state.oracleAnswered = true;
    setStatus("The oracle has heard you.");
    renderOracleAnswer();
    audio.play("accept");
    toast({ icon: "◉", title: "Answer received", message: "The oracle has recorded your answer.", tone: "cool" });
    trackEvent("oracle_answered", { category: String(question.category ?? "fate") });
  } catch (error) {
    state.oracleAnswerError = error?.message ?? "The oracle missed your answer.";
    setStatus(state.oracleAnswerError);
  } finally {
    state.oracleLoading = false;
  }
}

function updateRevealActions() {
  const awaitingAnswer = state.online !== false && state.oracleQuestion !== null && !state.oracleAnswered;
  const locked = state.rated || awaitingAnswer;
  const accept = $("#accept-reading");
  if (accept) accept.disabled = locked;
  const argue = $("#argue-reading");
  if (argue) argue.disabled = locked;
  const reroll = $("#reroll-reading");
  if (reroll) reroll.disabled = locked;
  const golden = $("#golden-reroll");
  if (golden) {
    golden.disabled = state.profile.shards < 2 || awaitingAnswer;
    golden.title = awaitingAnswer
      ? "Answer the oracle's question before sentencing fate."
      : state.profile.shards < 2
        ? "Need 2 fate shards for a guaranteed Rare or better."
        : "Spend 2 shards for a guaranteed Rare or better.";
  }
}

function announceAchievements(ids = []) {
  const known = new Set(ACHIEVEMENT_DEFS.map(definition => definition.id));
  const unlocked = [...new Set(Array.isArray(ids) ? ids : [])].filter(id => known.has(id));
  if (!unlocked.length) return;
  for (const id of unlocked) {
    const definition = ACHIEVEMENT_DEFS.find(item => item.id === id);
    if (!definition) continue;
    toast({
      icon: definition.icon,
      title: "Achievement unlocked",
      message: `${definition.name} — ${definition.description}`,
      tone: "gold",
      duration: 5200
    });
  }
  audio.play("achievement");
  confetti({ count: 46 });
}

let ratingChain = Promise.resolve();

function sendRating(reading, action) {
  if (!Number.isSafeInteger(reading?.readingId)) return Promise.resolve(null);
  const task = ratingChain
    .catch(() => null)
    .then(async () => {
      try {
        const result = await api(`/readings/${reading.readingId}/rate`, { method: "POST", body: { action } });
        if (result?.progression) applyServerProgression(result.progression);
        announceAchievements(result?.achievementsUnlocked);
        return result;
      } catch {
        return null;
      }
    });
  ratingChain = task;
  return task;
}

async function rateReading(action) {
  const reading = state.current;
  if (!reading || state.readingInFlight) return;
  const awaitingAnswer = state.online !== false && state.oracleQuestion !== null && !state.oracleAnswered;
  if (awaitingAnswer) return;
  if ((action === "accept" || action === "argue") && state.rated) return;
  trackEvent("rating", { action, online: state.online !== false });
  if (action === "golden") {
    if (state.profile.shards < 2) {
      audio.play("error");
      toast({ icon: "✦", title: "Not enough shards", message: "A golden reroll costs 2 fate shards. Accept fate or finish a contract.", tone: "danger" });
      return;
    }
    state.profile.shards -= 2;
    state.profile.stats.goldenRerolls = (state.profile.stats.goldenRerolls ?? 0) + 1;
    state.rated = true;
    updateRevealActions();
    saveProfile();
    renderHud();
    audio.play("golden");
    if (game.state === "revealed") game.send("RATE");
    const rating = await sendRating(reading, "reroll");
    if (rating?.progression) {
      state.profile.shards = Math.max(0, state.profile.shards - 2);
    }
    state.profile.stats.rerolls += 1;
    applyQuestEventToProfile("reroll", 1);
    changeFavor(-3);
    saveProfile();
    renderHome();
    renderAchievements();
    await getReading(state.lastFeatures ?? randomFeatures(), { source: state.lastSource, minRarity: "rare", golden: true });
    return;
  }
  if (action === "reroll") {
    state.rated = true;
    updateRevealActions();
    if (game.state === "revealed") game.send("RATE");
    const reward = actionReward("reroll");
    addXp(reward.xp);
    state.profile.stats.rerolls += 1;
    applyQuestEventToProfile("reroll", 1);
    changeFavor(reward.favor);
    saveProfile();
    renderHud();
    renderHome();
    renderAchievements();
    audio.play("reroll");
    await sendRating(reading, "reroll");
    await getReading(state.lastFeatures ?? randomFeatures(), { source: state.lastSource });
    return;
  }
  if (action === "accept" || action === "argue") {
    state.rated = true;
    updateRevealActions();
    if (game.state === "revealed") game.send("RATE");
    const reward = actionReward(action);
    addXp(reward.xp);
    if (action === "accept") state.profile.stats.accepts += 1;
    else state.profile.stats.argues += 1;
    applyQuestEventToProfile(action, 1);
    changeFavor(reward.favor);
    saveProfile();
    renderHud();
    renderHome();
    renderQuests();
    renderAchievements();
    if (action === "accept") {
      audio.play("accept");
      toast({ icon: "♡", title: "Fate accepted", message: "The oracle is insufferably pleased. +6 favor.", tone: "warm" });
    } else {
      audio.play("argue");
      toast({ icon: "⚡", title: "Objection filed", message: "The oracle added it to its imaginary paperwork. −5 favor.", tone: "danger" });
    }
    void sendRating(reading, action);
  }
}

function randomFeatures() {
  const categories = ["wide", "thumb", "fist", "small", "balanced"];
  const category = categories[Math.floor(Math.random() * categories.length)];
  const values = {
    wide: { size: 0.45, spread: 1.3, thumb: 0.4, curled: 0.2 },
    thumb: { size: 0.4, spread: 0.7, thumb: 0.85, curled: 0.3 },
    fist: { size: 0.4, spread: 0.5, thumb: 0.3, curled: 0.85 },
    small: { size: 0.12, spread: 0.5, thumb: 0.4, curled: 0.5 },
    balanced: { size: 0.35, spread: 0.7, thumb: 0.4, curled: 0.4 }
  }[category];
  return { ...values, fingers: { thumb: values.thumb, index: 0.5, middle: 0.5, ring: 0.5, pinky: 0.5 } };
}

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17]
];
const HAND_TIP_INDEXES = new Set([4, 8, 12, 16, 20]);

function drawLandmarks(landmarks) {
  const { canvas, context, video } = scanUi;
  if (!canvas || !video) return;
  const width = video.videoWidth || 640;
  const height = video.videoHeight || 480;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  if (!context) return;
  context.clearRect(0, 0, width, height);
  if (!landmarks) return;
  context.save();
  context.lineWidth = 2;
  context.strokeStyle = "rgba(255, 209, 102, .72)";
  context.shadowColor = "rgba(255, 209, 102, .8)";
  context.shadowBlur = 5;
  context.beginPath();
  for (const [from, to] of HAND_CONNECTIONS) {
    const start = landmarks[from];
    const end = landmarks[to];
    if (!start || !end) continue;
    context.moveTo(start.x * width, start.y * height);
    context.lineTo(end.x * width, end.y * height);
  }
  context.stroke();
  context.shadowBlur = 0;
  for (let index = 0; index < landmarks.length; index += 1) {
    const point = landmarks[index];
    const tip = HAND_TIP_INDEXES.has(index);
    context.beginPath();
    context.arc(point.x * width, point.y * height, tip ? 5 : 3, 0, Math.PI * 2);
    context.fillStyle = tip ? "#ffd166" : "#ff7a59";
    context.fill();
  }
  context.restore();
}

function setScanStatus(message, signal = "searching") {
  const { status, signal: signalState, statusDot, scanner } = scanUi;
  if (status && status.textContent !== message) status.textContent = message;
  const label = SCAN_LABELS[signal] ?? signal.toUpperCase();
  if (signalState && signalState.textContent !== label) signalState.textContent = label;
  if (statusDot && statusDot.dataset.state !== signal) statusDot.dataset.state = signal;
  if (scanner && scanner.dataset.signal !== signal) scanner.dataset.signal = signal;
}

function setStability(value) {
  const bar = scanUi.stability;
  if (!bar) return;
  const stableValue = String(Math.round(Math.max(0, Math.min(100, value))));
  if (bar.dataset.value === stableValue) return;
  bar.dataset.value = stableValue;
  bar.style.width = `${stableValue}%`;
}

function setCountdown(remaining, progress) {
  const { countdown, countdownArc: arc, countdownRing: ring } = scanUi;
  const label = String(remaining);
  if (countdown && countdown.textContent !== label) countdown.textContent = label;
  const offset = (276.46 * (1 - Math.max(0, Math.min(1, progress)))).toFixed(1);
  if (arc && arc.dataset.offset !== offset) {
    arc.dataset.offset = offset;
    arc.style.strokeDashoffset = offset;
  }
  const locked = progress >= 1;
  if (ring && ring.classList.contains("locked") !== locked) ring.classList.toggle("locked", locked);
}

function resetScanUi() {
  const empty = $("#scanner-empty");
  if (empty) empty.hidden = false;
  $("#scan-flash")?.classList.remove("active");
  const debug = $("#debug-overlay");
  if (debug) debug.hidden = true;
  setScanStatus("Starting the camera on this device…", "searching");
  setStability(0);
  setCountdown(3, 0);
}

async function startScan() {
  if (game.state !== "idle") game.reset();
  game.send("START_SCAN");
  showScreen("scan");
  resetScanUi();
  try {
    const camera = await startCamera($("#camera-video"));
    if (state.screen !== "scan") {
      camera.stop();
      return;
    }
    state.camera = camera;
    $("#scanner-empty").hidden = true;
    setScanStatus("Place one open hand in view.", "searching");
    audio.play("whoosh");
    beginTracking();
  } catch (error) {
    stopCamera();
    game.reset();
    setScanStatus(error.message, "error");
    audio.play("error");
    setStatus("Camera unavailable. You can still get a no-camera reading.");
    if (state.screen === "scan") {
      toast({ icon: "◉", title: "Camera unavailable", message: "No problem. The no-camera reading is fully operational.", tone: "danger" });
    }
  }
}

function beginTracking() {
  let previous = null;
  let stableSince = null;
  let latestFeatures = null;
  let previousRemaining = null;
  const tick = () => {
    if (!state.camera) return;
    try {
      const landmarks = state.camera.detect();
      drawLandmarks(landmarks);
      if (!landmarks) {
        if (game.state === "holding") game.send("HAND_MOVED");
        stableSince = null;
        previous = null;
        latestFeatures = null;
        previousRemaining = null;
        setScanStatus("Place one open hand in view.", "searching");
        setStability(0);
        setCountdown(3, 0);
        state.animationFrame = requestAnimationFrame(tick);
        return;
      }
      latestFeatures = extractFeatures(landmarks);
      const movement = movementBetween(previous, landmarks);
      if (movement > HAND_CONFIG.movementLimit) {
        if (game.state === "holding") game.send("HAND_MOVED");
        stableSince = null;
        previousRemaining = null;
        setScanStatus("Hold still; the countdown has reset.", "unstable");
        setStability(15);
      } else {
        setStability(Math.max(20, 100 - (movement / HAND_CONFIG.movementLimit) * 100));
        setScanStatus(stableSince !== null ? "Keep your hand steady." : "Hand found. Locking on…", stableSince !== null ? "locked" : "found");
      }
      previous = landmarks.map(point => ({ x: point.x, y: point.y }));
      if (stableSince === null) {
        stableSince = performance.now();
        if (game.state === "detecting") game.send("HAND_STABLE");
      }
      const elapsed = performance.now() - stableSince;
      const remaining = Math.max(0, Math.ceil((HAND_CONFIG.holdMs - elapsed) / 1000));
      const progress = Math.min(1, elapsed / HAND_CONFIG.holdMs);
      setCountdown(remaining, progress);
      if (remaining > 0 && remaining !== previousRemaining) {
        audio.play("tick");
        previousRemaining = remaining;
      }
      if (remaining === 0 && previousRemaining !== 0) {
        previousRemaining = 0;
        audio.play("lock");
      }
      if (location.search.includes("debug=1")) {
        const debug = $("#debug-overlay");
        if (debug) {
          debug.hidden = false;
          debug.textContent = `category: ${classifyFeatures(latestFeatures)}\n${JSON.stringify(latestFeatures, null, 2)}`;
        }
      }
      if (elapsed >= HAND_CONFIG.holdMs) {
        const features = latestFeatures;
        game.send("HOLD_COMPLETE");
        stopCamera();
        const flash = $("#scan-flash");
        if (flash) {
          flash.classList.add("active");
          setTimeout(() => flash.classList.remove("active"), 450);
        }
        const scanner = $("#scanner");
        const rect = scanner?.getBoundingClientRect();
        if (rect) burst({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, count: 50 });
        screenFlash("rgba(255, 209, 102, 0.28)");
        void getReading(features, { source: "camera" });
        return;
      }
    } catch {
      setScanStatus("Hand tracking stopped. Try the no-camera reading.", "error");
      stopCamera();
      game.reset();
      state.animationFrame = 0;
      return;
    }
    state.animationFrame = requestAnimationFrame(tick);
  };
  state.animationFrame = requestAnimationFrame(tick);
}

function stopCamera() {
  if (state.animationFrame) cancelAnimationFrame(state.animationFrame);
  state.animationFrame = 0;
  if (state.camera) state.camera.stop();
  state.camera = null;
  const canvas = scanUi.canvas;
  const context = scanUi.context;
  if (canvas && context) {
    context.clearRect(0, 0, canvas.width, canvas.height);
  }
}

function wrapText(context, text, { x, y, maxWidth, lineHeight, maxY }) {
  const paragraphs = String(text).split("\n");
  let cursor = y;
  for (const paragraph of paragraphs) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (context.measureText(candidate).width > maxWidth && line) {
        if (cursor + lineHeight > maxY) return cursor;
        context.fillText(line, x, cursor);
        cursor += lineHeight;
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) {
      if (cursor + lineHeight > maxY) return cursor;
      context.fillText(line, x, cursor);
      cursor += lineHeight;
    }
    cursor += lineHeight * 0.45;
  }
  return cursor;
}

async function makeShareCard(fortune, tier = rarityForFortune(fortune)) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const context = canvas.getContext("2d");
  const background = context.createLinearGradient(0, 0, 1080, 1080);
  background.addColorStop(0, "#171020");
  background.addColorStop(0.55, "#261a31");
  background.addColorStop(1, "#120d18");
  context.fillStyle = background;
  context.fillRect(0, 0, 1080, 1080);
  const glow = context.createRadialGradient(760, 190, 20, 760, 190, 540);
  glow.addColorStop(0, `${tier.color}66`);
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, 1080, 1080);
  context.strokeStyle = tier.color;
  context.lineWidth = 4;
  context.strokeRect(48, 48, 984, 984);
  context.strokeStyle = "rgba(255, 255, 255, .14)";
  context.lineWidth = 1;
  context.strokeRect(66, 66, 948, 948);
  context.textAlign = "center";
  context.fillStyle = "#ffd166";
  context.font = "700 30px Arial";
  context.fillText("THE HAND OF DOOM", 540, 140);
  context.fillStyle = tier.color;
  context.font = "700 28px Arial";
  context.fillText(starString(tier), 540, 198);
  context.fillStyle = "#f4e7d3";
  context.font = "700 26px Arial";
  context.fillText(fortune.category.toUpperCase(), 540, 258);
  context.textAlign = "left";
  context.fillStyle = "#f4e7d3";
  context.font = "42px Georgia";
  const text = [fortune.opening, ...Object.values(fortune.fingerLines ?? {}), fortune.closing].filter(Boolean).join("\n\n");
  wrapText(context, text, { x: 110, y: 342, maxWidth: 860, lineHeight: 56, maxY: 905 });
  context.textAlign = "center";
  context.fillStyle = "#b9a98f";
  context.font = "22px Arial";
  context.fillText("A very confident prediction about ordinary life.", 540, 1000);
  if (fortune.mature) {
    context.fillStyle = "#69271f";
    context.beginPath();
    context.arc(920, 132, 52, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#fffaf2";
    context.font = "700 30px Arial";
    context.fillText("18+", 920, 143);
  }
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Share card could not be created.");
  const file = new File([blob], "hand-of-doom-reading.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({ files: [file], title: "The Hand of Doom" });
      return;
    } catch (error) {
      if (error?.name === "AbortError") throw error;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "hand-of-doom-reading.png";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
  try {
    if (navigator.clipboard) await navigator.clipboard.writeText(formatFortuneText(fortune));
  } catch {}
  setStatus("Share card downloaded. Its 18+ badge is included when the fortune is mature.");
}

function formatFortuneText(fortune) {
  const lines = Object.values(fortune.fingerLines ?? {});
  return [fortune.mature ? "18+" : "", fortune.opening, ...lines, fortune.closing].filter(Boolean).join("\n\n");
}

function applyShareProgress() {
  const key = state.current?.readingId ?? state.current?.fortune?.id;
  if (key !== undefined && state.sharedKey === key) return;
  state.sharedKey = key;
  state.profile.stats.shares = (state.profile.stats.shares ?? 0) + 1;
  applyQuestEventToProfile("share", 1);
  saveProfile();
  trackEvent("share", { mature: Boolean(state.current?.fortune?.mature) });
  audio.play("coin");
  void api("/players/me/share", { method: "POST" })
    .then(progression => applyServerProgression(progression))
    .catch(() => {});
}

async function shareCurrent() {
  if (!state.current) return;
  if (state.current.fortune.mature) {
    $("#share-confirm").showModal();
    return;
  }
  try {
    await makeShareCard(state.current.fortune, state.current.rarity);
    applyShareProgress();
  } catch (error) {
    if (error?.name !== "AbortError") setStatus("The share card was not shared.");
  }
}

async function syncAchievements({ silent = false } = {}) {
  try {
    const data = await api("/players/me/progress");
    applyServerProgression(data.progression, { render: false });
    const earned = (data.achievements ?? []).filter(item => item.earned_at).map(item => item.id);
    if (!state.profile.achievementsInitialized) {
      state.profile.earnedAchievements = [...new Set([...state.profile.earnedAchievements, ...earned])].sort();
      state.profile.achievementsInitialized = true;
      saveProfile();
      renderAchievements();
      renderHome();
      return data;
    }
    const localEarned = new Set(state.profile.earnedAchievements);
    const newIds = earned.filter(id => !localEarned.has(id));
    state.profile.earnedAchievements = [...new Set([...localEarned, ...earned])].sort();
    saveProfile();
    if (newIds.length && !silent) {
      announceAchievements(newIds);
    }
    renderAchievements();
    renderHome();
    return data;
  } catch {
    return null;
  }
}

async function loadCodex({ silent = false } = {}) {
  if (!silent) {
    state.codexLoaded = false;
    renderCodex();
  }
  try {
    await syncMatureSetting();
    const result = await api("/codex");
    state.codex = Array.isArray(result.fortunes) ? result.fortunes : [];
    cacheCodex(state.codex);
    state.codexLoaded = true;
    state.profile.stats.collected = Math.max(state.profile.stats.collected, visibleCodex().length);
    saveProfile();
    renderCodex();
    renderHome();
    renderRankCard();
  } catch {
    if (!state.codex.length) state.codex = loadCachedCodex();
    state.codexLoaded = true;
    if (!silent || state.screen === "codex") renderCodex();
    if (!silent) {
      setStatus(visibleCodex().length
        ? "The codex is offline. Showing the cards remembered on this device."
        : "The codex is offline. Your local fallback stays all-ages.");
    }
  }
}

function markMaturePending() {
  state.maturePending = true;
  setStoredItem(maturePendingKey, "true");
}

function clearMaturePending() {
  state.maturePending = false;
  removeStoredItem(maturePendingKey);
}

function hideMatureContent() {
  if (state.current?.fortune?.mature) {
    state.current = null;
    $("#fortune-card").replaceChildren(createElement("p", "safe-message", "After Dark is off. Read an all-ages fortune when you are ready."));
    $("#mature-badge").hidden = true;
  }
  $$("#codex-list .collection-item").filter(item => item.querySelector(".mature-badge")).forEach(item => item.remove());
  if ($("#daily-result .mature-badge")) {
    $("#daily-result").replaceChildren(createElement("p", "safe-message", "After Dark is off. Reveal an all-ages daily omen instead."));
  }
  $("#reading-offline-note").hidden = true;
  $("#daily-offline-note").hidden = true;
  if ($("#share-confirm").open) $("#share-confirm").close();
  renderCodex();
}

async function syncMatureSetting() {
  if (state.maturePending) {
    const body = state.matureEnabled ? { confirmed: true } : { enabled: false };
    const result = await api("/players/me/mature", { method: "POST", body });
    state.matureConfirmed = result.matureConfirmed;
    state.matureEnabled = result.matureEnabled;
    setStoredItem(matureEnabledKey, String(state.matureEnabled));
    clearMaturePending();
    $("#mature-toggle").checked = state.matureEnabled;
    return state.matureEnabled;
  }
  const result = await api("/players/me/settings");
  state.matureConfirmed = result.matureConfirmed;
  if (getStoredItem(matureEnabledKey) === "false" && result.matureEnabled) {
    state.matureEnabled = false;
    markMaturePending();
    const disabled = await api("/players/me/mature", { method: "POST", body: { enabled: false } });
    state.matureConfirmed = disabled.matureConfirmed;
    state.matureEnabled = disabled.matureEnabled;
    clearMaturePending();
    hideMatureContent();
    return false;
  }
  if (!state.matureConfirmed || !result.matureEnabled) {
    state.matureEnabled = false;
    setStoredItem(matureEnabledKey, "false");
    hideMatureContent();
  } else {
    state.matureEnabled = true;
    setStoredItem(matureEnabledKey, "true");
  }
  $("#mature-toggle").checked = state.matureEnabled;
  return state.matureEnabled;
}

async function setMatureEnabled(enabled) {
  state.matureEnabled = enabled;
  setStoredItem(matureEnabledKey, String(enabled));
  markMaturePending();
  if (!enabled) {
    $("#mature-confirm").hidden = true;
    hideMatureContent();
  }
  try {
    await syncMatureSetting();
    setOfflineNote(false);
    setStatus(enabled ? "After Dark is on." : "After Dark is off.");
    toast({
      icon: enabled ? "🌙" : "☾",
      title: enabled ? "After Dark is on" : "After Dark is off",
      message: enabled ? "The adult-humor pack is enabled. The oracle is being weird about it." : "The all-ages pack is back in charge.",
      tone: enabled ? "cool" : "muted"
    });
  } catch {
    setOfflineNote(enabled);
    setStatus(enabled ? "After Dark is offline. The all-ages fallback is ready." : "After Dark will stay off in this browser while offline.");
  }
  $("#mature-toggle").checked = state.matureEnabled;
  renderCodex();
  renderHome();
}

async function claimDaily({ silent = false } = {}) {
  if (state.dailyLoading) return;
  ensureDailyState();
  const today = dayKey();
  const alreadyClaimed = state.profile.dailyClaimedDate === today;
  state.dailyLoading = true;
  renderDaily();
  if (!silent) {
    $("#daily-result").replaceChildren(createElement("p", "empty-state", "Consulting the daily omen…"));
    $("#daily-empty").hidden = true;
  }
  try {
    await syncMatureSetting();
    const reading = await api("/daily", { method: "POST", body: {} });
    const tier = reading.rarity?.id ? reading.rarity : rarityFor(`daily:${reading.fortune.id}:${today}`);
    const article = appendFortune($("#daily-result"), reading.fortune, { rarity: tier });
    article?.classList.add("flip-in");
    $("#daily-empty").hidden = true;
    state.profile.dailyStreak = Math.max(state.profile.dailyStreak, Number(reading.streak) || 0);
    const serverClaimed = Boolean(reading.alreadyClaimed);
    if (!alreadyClaimed && !serverClaimed) {
      state.profile.dailyClaimedDate = today;
      state.profile.stats.daily += 1;
      const reward = reading.rewards
        ? { xp: Math.max(0, Number(reading.rewards.xp) || 0), shards: Math.max(0, Number(reading.rewards.shards) || 0) }
        : dailyReward(state.profile.dailyStreak);
      addXp(reward.xp);
      state.profile.shards += reward.shards;
      applyQuestEventToProfile("daily", 1);
      trackEvent("daily_claim", { streak: state.profile.dailyStreak, xp: reward.xp, shards: reward.shards });
      saveProfile();
      if (!silent) {
        audio.play("daily");
        audio.play("coin");
        const stage = $(".daily-stage");
        const rect = stage?.getBoundingClientRect();
        if (rect) burst({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, count: 54, colors: [tier.color, "#ffd166", "#ff7a59"] });
        toast({
          icon: "☀",
          title: `${state.profile.dailyStreak}-day streak`,
          message: `+${reward.xp} XP and +${reward.shards} shards. The calendar is rattled.`,
          tone: "gold"
        });
        floatText(`+${reward.xp} XP`, { x: window.innerWidth / 2, y: window.innerHeight / 2, color: "#ffd166" });
        if (state.profile.dailyStreak >= 7) confetti({ count: 110 });
      }
    }
    applyServerProgression(reading.progression, { render: false });
    saveProfile();
    setOfflineNote(false);
    $("#daily-offline-note").hidden = true;
  } catch {
    const reading = pickFallback(randomFeatures());
    const tier = rarityFor(`daily:${reading.fortune.id}:${today}`);
    const article = appendFortune($("#daily-result"), reading.fortune, { rarity: tier });
    article?.classList.add("flip-in");
    $("#daily-empty").hidden = true;
    if (!alreadyClaimed) {
      const streakUpdate = updateStreak({ streak: state.profile.dailyStreak, lastDate: state.profile.dailyClaimedDate }, today);
      state.profile.dailyStreak = streakUpdate.streak;
      state.profile.dailyClaimedDate = today;
      state.profile.stats.daily += 1;
      const reward = dailyReward(state.profile.dailyStreak);
      addXp(reward.xp);
      state.profile.shards += reward.shards;
      applyQuestEventToProfile("daily", 1);
      saveProfile();
      if (!silent) {
        audio.play("daily");
        audio.play("coin");
        toast({
          icon: "☀",
          title: "Offline omen granted",
          message: `The oracle is offline, but the local deck still paid +${reward.xp} XP and +${reward.shards} shards.`,
          tone: "warm"
        });
      }
    }
    if (state.matureEnabled) {
      setOfflineNote(true);
      $("#daily-offline-note").hidden = false;
    }
  } finally {
    state.dailyLoading = false;
    renderDaily();
    renderHud();
    renderHome();
    renderAchievements();
  }
}

function ensureConsent() {
  if (getStoredItem(consentKey) === "accepted") return true;
  $("#consent").hidden = false;
  $("#consent-title").focus();
  return false;
}

function renderAccount() {
  const player = state.account;
  const copy = $("#account-copy");
  if (!copy) return;
  const signedIn = Boolean(player && !player.isGuest);
  copy.textContent = signedIn
    ? `Signed in as ${player.displayName}${player.email ? ` (${player.email})` : ""}. Progress syncs across devices.`
    : state.accountExpired
      ? "Your session expired. Sign in again to sync progress across devices."
      : "Playing as a guest. Create an account to carry your rank and codex to other devices.";
  const open = $("#account-open");
  if (open) {
    open.hidden = signedIn;
    open.textContent = state.accountExpired ? "Sign in to sync" : "Sign in";
  }
  const logout = $("#account-logout");
  if (logout) logout.hidden = !signedIn;
}

function setAccountMode(mode) {
  state.accountMode = mode === "register" ? "register" : "login";
  const isRegister = state.accountMode === "register";
  const loginButton = $("#account-mode-login");
  const registerButton = $("#account-mode-register");
  loginButton?.classList.toggle("active", !isRegister);
  registerButton?.classList.toggle("active", isRegister);
  loginButton?.setAttribute("aria-pressed", String(!isRegister));
  registerButton?.setAttribute("aria-pressed", String(isRegister));
  $("#account-name-field").hidden = !isRegister;
  $("#account-password").autocomplete = isRegister ? "new-password" : "current-password";
  $("#account-name").required = isRegister;
  $("#account-submit").textContent = isRegister ? "Create account" : "Sign in";
  setAccountStatus("");
}

function setAccountStatus(message = "") {
  const status = $("#account-form-status");
  if (status) status.textContent = message;
}

async function importLocalProgress(serverProgression, localProfile = state.profile) {
  const local = localProfile;
  const localValue = local.xp + local.shards + local.stats.readings + local.dailyStreak + local.stats.collected;
  if (localValue <= 0) return null;

  const serverXp = Number(serverProgression?.xp) || 0;
  const serverReadings = Number(serverProgression?.stats?.readings) || 0;
  if (serverXp > 0 || serverReadings > 0) return null;

  try {
    return await api("/players/me/import", {
      method: "POST",
      body: {
        xp: local.xp,
        shards: local.shards,
        favor: local.favor,
        streak: local.streak,
        lastReadDate: local.lastReadDate,
        dailyStreak: local.dailyStreak,
        dailyClaimedDate: local.dailyClaimedDate,
        stats: {
          readings: local.stats.readings,
          argues: local.stats.argues,
          accepts: local.stats.accepts,
          rerolls: local.stats.rerolls,
          camera: local.stats.camera,
          daily: local.stats.daily,
          newFortunes: local.stats.newFortunes,
          goldenRerolls: local.stats.goldenRerolls,
          shares: local.stats.shares
        }
      }
    });
  } catch {
    return null;
  }
}

async function startServerSession() {
  let session = null;
  if (getSessionToken()) {
    try {
      session = await getMe();
    } catch (error) {
      if (error.status !== 401 && error.status !== 404) throw error;
      clearSessionToken();
    }
  }

  if (session) {
    state.account = session.player ?? null;
    state.accountExpired = false;
    const imported = await importLocalProgress(session.progression, state.profile);
    applyServerProgression(imported ?? session.progression, { render: false });
    renderAccount();
    return session;
  }

  const localProfile = state.profile;
  try {
    session = await authGuest(getPlayerId());
  } catch (error) {
    if (error.status === 409) {
      state.account = null;
      state.accountExpired = true;
      renderAccount();
      setStatus("Your account session expired. Sign in again to sync progress; offline play is still available.");
      return null;
    }
    throw error;
  }

  state.account = session.player ?? null;
  state.accountExpired = false;
  const imported = await importLocalProgress(session.progression, localProfile);
  applyServerProgression(imported ?? session.progression, { render: false });
  renderAccount();
  return session;
}

async function submitAccount() {
  if (state.accountLoading) return;
  const mode = state.accountMode;
  const email = ($("#account-email")?.value ?? "").trim();
  const password = $("#account-password")?.value ?? "";
  const displayName = ($("#account-name")?.value ?? "").trim();
  if (!email || !password) {
    setAccountStatus("Email and password are required.");
    return;
  }
  if (mode === "register" && !displayName) {
    setAccountStatus("Pick a display name between 2 and 24 characters.");
    return;
  }

  state.accountLoading = true;
  const submitButton = $("#account-submit");
  if (submitButton) submitButton.disabled = true;
  setAccountStatus(mode === "register" ? "Creating account…" : "Signing in…");
  try {
    const result = mode === "register"
      ? await registerAccount({ email, password, displayName })
      : await loginAccount(email, password);
    state.account = result.player ?? null;
    state.accountExpired = false;
    const imported = mode === "register" ? await importLocalProgress(result.progression, state.profile) : null;
    applyServerProgression(imported ?? result.progression, { render: false });
    renderProgressionSurfaces();
    renderAccount();
    trackEvent(mode === "register" ? "account_registered" : "account_login");
    const panel = $("#account-panel");
    if (panel) panel.hidden = true;
    if ($("#account-password")) $("#account-password").value = "";
    setAccountStatus("");
    toast({
      icon: "♛",
      title: mode === "register" ? "Account forged" : "Welcome back",
      message: mode === "register"
        ? "Your doom now travels with you. The oracle is taking notes."
        : `Signed in as ${result.player?.displayName ?? "the returning oracle"}.`,
      tone: "gold"
    });
    await syncAchievements({ silent: true });
    await loadCodex({ silent: true });
  } catch (error) {
    setAccountStatus(error?.message ?? "The account ledger is unavailable.");
  } finally {
    state.accountLoading = false;
    if (submitButton) submitButton.disabled = false;
  }
}

async function signOut() {
  try {
    await logoutAccount();
  } catch {}
  clearSessionToken();
  removeStoredItem("hand-of-doom-player-id");
  removeStoredItem(profileKey);
  location.reload();
}

function setFeedbackStatus(message = "") {
  const status = $("#feedback-status");
  if (status) status.textContent = message;
}

async function submitFeedback() {
  if (state.feedbackLoading) return;
  const kind = $("#feedback-kind")?.value ?? "other";
  const message = ($("#feedback-message")?.value ?? "").trim();
  if (!message) {
    setFeedbackStatus("Add a sentence or two before sending.");
    return;
  }
  state.feedbackLoading = true;
  const button = $("#feedback-send");
  if (button) button.disabled = true;
  setFeedbackStatus("Sending your grievance into the void…");
  try {
    await api("/feedback", { method: "POST", body: { kind, message } });
    trackEvent("feedback_submitted", { kind });
    setFeedbackStatus("Received. The oracle has added it to the pile.");
    if ($("#feedback-message")) $("#feedback-message").value = "";
    audio.play("coin");
    setTimeout(() => {
      const panel = $("#feedback-panel");
      if (panel) panel.hidden = true;
      setFeedbackStatus("");
    }, 1800);
  } catch (error) {
    setFeedbackStatus(error?.message ?? "The feedback could not be sent. Try again later.");
  } finally {
    state.feedbackLoading = false;
    if (button) button.disabled = false;
  }
}

const LEADERBOARD_BOARDS = Object.freeze([
  { id: "xp", label: "Season XP", unit: "points" },
  { id: "readings", label: "Readings", unit: "readings" },
  { id: "discoveries", label: "Discoveries", unit: "finds" },
  { id: "rarity", label: "Rarity", unit: "rarity score" },
  { id: "streak", label: "Best streak", unit: "days" }
]);

function renderLeaderboard() {
  const filters = $("#leaderboard-filters");
  if (filters && !filters.children.length) {
    for (const board of LEADERBOARD_BOARDS) {
      const button = createElement("button", "filter-chip", board.label);
      button.type = "button";
      button.dataset.board = board.id;
      filters.append(button);
    }
  }
  $$("#leaderboard-filters .filter-chip").forEach(button => {
    button.classList.toggle("active", button.dataset.board === state.leaderboardBoard);
  });

  const season = state.season;
  const board = state.leaderboard;
  const boardDefinition = LEADERBOARD_BOARDS.find(item => item.id === state.leaderboardBoard) ?? LEADERBOARD_BOARDS[0];
  const seasonCopy = $("#leaderboard-season-copy");
  if (seasonCopy && season?.season) {
    const ends = new Date(season.season.endsAt);
    seasonCopy.textContent = `${season.season.name} · ends ${ends.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}. The oracle denies playing favorites.`;
    const homeCopy = $("#home-leaderboard-copy");
    if (homeCopy) homeCopy.textContent = `${season.season.name} · ${formatNumber(season.points ?? 0)} points this season.`;
  }

  const me = board?.entries?.find(entry => entry.isMe);
  const personal = $("#leaderboard-personal");
  if (personal) personal.textContent = me ? `${me.rankName} · level ${me.level}` : (season?.position ? `Rank #${season.position}` : "Unranked");
  const personalCopy = $("#leaderboard-personal-copy");
  if (personalCopy) {
    personalCopy.textContent = me
      ? "You are on the board. The oracle is pretending not to care."
      : (season?.points ? `${formatNumber(season.points)} season points so far.` : "Receive a reading to enter the standings.");
  }
  setStat($("#leaderboard-points"), season?.points ?? 0);
  const position = $("#leaderboard-position");
  if (position) position.textContent = season?.position ? String(season.position) : "—";
  setStat($("#leaderboard-discoveries"), season?.discoveries ?? 0);

  const list = $("#leaderboard-list");
  if (!list) return;
  if (!board) return;
  list.replaceChildren();
  if (!board.entries?.length) {
    list.append(createElement("p", "empty-state", "No one has dared the season yet. Be the first name the oracle mutters."));
    return;
  }
  for (const entry of board.entries) {
    const item = createElement("article", `leaderboard-entry${entry.isMe ? " is-me" : ""}`);
    item.append(createElement("span", "leaderboard-place", `#${entry.rank}`));
    const copy = createElement("div", "leaderboard-copy");
    copy.append(
      createElement("strong", "", entry.displayName),
      createElement("span", "", `${entry.rankName} · level ${entry.level}`)
    );
    const score = createElement("span", "leaderboard-score", formatNumber(entry.score));
    score.append(createElement("small", "", boardDefinition.unit));
    item.append(copy, score);
    list.append(item);
  }
}

async function loadLeaderboard({ silent = false } = {}) {
  if (state.leaderboardLoading) return;
  state.leaderboardLoading = true;
  const list = $("#leaderboard-list");
  if (!silent && list) list.replaceChildren(createElement("p", "empty-state", "Consulting the standings…"));
  try {
    const [board, season] = await Promise.all([
      fetchLeaderboard(state.leaderboardBoard, 25),
      loadCurrentSeason()
    ]);
    state.leaderboard = board;
    state.season = season;
    renderLeaderboard();
    trackEvent("leaderboard_view", { board: state.leaderboardBoard });
  } catch {
    if (!silent && list) {
      list.replaceChildren(createElement("p", "empty-state", "The standings are offline. The oracle refuses to rank anyone it cannot see."));
    }
    if (!silent) setStatus("The leaderboard is offline.");
  } finally {
    state.leaderboardLoading = false;
  }
}

function showOmen(payload) {
  if (!payload || typeof payload !== "object") return;
  const title = payload.title ?? "A new omen";
  const message = payload.message ?? "The oracle has updated the cosmic noticeboard.";
  const key = payload.id ?? `${title}:${message}`;
  if (state.lastOmenKey === key) return;
  state.lastOmenKey = key;
  toast({
    icon: "☉",
    title: String(title).slice(0, 80),
    message: String(message).slice(0, 240),
    tone: "cool",
    duration: 6500
  });
}

function connectOracleEvents() {
  if (state.oracleEvents || typeof EventSource === "undefined") return;
  const source = new EventSource(eventsUrl());
  state.oracleEvents = source;
  source.addEventListener("omens", event => {
    try {
      const payload = JSON.parse(event.data);
      const omens = Array.isArray(payload) ? payload : payload?.data;
      if (Array.isArray(omens) && omens.length) showOmen(omens[0]);
    } catch {}
  });
  source.addEventListener("omen", event => {
    try {
      const payload = JSON.parse(event.data);
      showOmen(payload?.data ?? payload);
    } catch {}
  });
  source.addEventListener("leaderboard", () => {
    if (state.screen === "leaderboard") void loadLeaderboard({ silent: true });
  });
}

function showScreen(name) {
  if (name === state.screen) {
    if (name === "home" && game.state !== "idle") game.reset();
    if (name === "reveal") focusScreenHeading(name);
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    return;
  }
  cancelVisualEffects();
  if (state.screen === "scan" && name !== "scan") {
    stopCamera();
    if (["detecting", "holding"].includes(game.state)) game.send("CANCEL");
  }
  if (state.screen === "reading" && name !== "reading") {
    state.readingToken += 1;
    stopRitual();
    if (game.state === "reading") game.reset();
  }
  if (name === "home" && game.state !== "idle") game.reset();
  state.screen = name;
  $$(".screen").forEach(screen => screen.classList.toggle("active", screen.dataset.screen === name));
  $$(".nav-button").forEach(button => button.classList.toggle("active", button.dataset.screen === name));
  document.body.dataset.screen = name;
  focusScreenHeading(name);
  if (name === "home") renderHome();
  if (name === "daily") {
    ensureDailyState();
    renderDaily();
    if (state.profile.dailyClaimedDate === dayKey() && !$("#daily-result")?.children.length) {
      void claimDaily({ silent: true });
    }
  }
  if (name === "codex") {
    renderCodex();
    void loadCodex({ silent: state.codexLoaded && state.codex.length > 0 });
  }
  if (name === "achievements") {
    renderAchievements();
    void syncAchievements({ silent: true });
  }
  if (name === "leaderboard") {
    renderLeaderboard();
    void loadLeaderboard();
  }
  if (name === "settings") {
    $("#mature-toggle").checked = state.matureEnabled;
    updateSoundButton();
    renderAccount();
  }
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

function connectEvents() {
  $("#accept-consent").addEventListener("click", () => {
    setStoredItem(consentKey, "accepted");
    $("#consent").hidden = true;
    audio.play("lock");
    void startScan();
  });
  $("#cancel-consent").addEventListener("click", () => {
    $("#consent").hidden = true;
    $("#open-camera").focus();
  });
  $("#home-link").addEventListener("click", event => {
    event.preventDefault();
    showScreen("home");
  });
  $("#open-camera").addEventListener("click", () => {
    if (ensureConsent()) void startScan();
  });
  $("#no-camera").addEventListener("click", () => void getReading(randomFeatures(), { source: "fate" }));
  $("#cancel-scan").addEventListener("click", () => showScreen("home"));
  $("#scan-skip").addEventListener("click", () => {
    stopCamera();
    if (game.state !== "idle") game.reset();
    void getReading(randomFeatures(), { source: "fate" });
  });
  $("#accept-reading").addEventListener("click", () => void rateReading("accept"));
  $("#argue-reading").addEventListener("click", () => void rateReading("argue"));
  $("#reroll-reading").addEventListener("click", () => void rateReading("reroll"));
  $("#golden-reroll").addEventListener("click", () => void rateReading("golden"));
  $("#share-reading").addEventListener("click", () => void shareCurrent());
  $("#oracle-answer-input").addEventListener("input", () => {
    const input = $("#oracle-answer-input");
    const submit = $("#oracle-submit-answer");
    if (state.oracleAnswered) return;
    if (submit) submit.disabled = state.oracleLoading || !(input?.value ?? "").trim();
  });
  $("#oracle-submit-answer").addEventListener("click", () => void handleOracleAnswerSubmit());
  $("#claim-daily").addEventListener("click", () => void claimDaily());
  $("#sound-toggle").addEventListener("click", () => setSound(!state.sound));
  $("#settings-sound").addEventListener("click", () => setSound(!state.sound));
  $("#mature-toggle").addEventListener("change", event => {
    if (event.currentTarget.checked) {
      event.currentTarget.checked = false;
      $("#mature-confirm").hidden = false;
    } else {
      void setMatureEnabled(false);
    }
  });
  $("#confirm-mature").addEventListener("click", async () => {
    $("#mature-confirm").hidden = true;
    $("#mature-toggle").checked = true;
    await setMatureEnabled(true);
  });
  $("#cancel-mature").addEventListener("click", () => {
    $("#mature-confirm").hidden = true;
    $("#mature-toggle").checked = state.matureEnabled;
  });
  $("#confirm-share").addEventListener("click", async () => {
    $("#share-confirm").close();
    if (!state.current?.fortune.mature || !state.matureEnabled) return;
    try {
      await makeShareCard(state.current.fortune, state.current.rarity);
      applyShareProgress();
    } catch (error) {
      if (error?.name !== "AbortError") setStatus("The share card was not shared.");
    }
  });
  $("#cancel-share").addEventListener("click", () => $("#share-confirm").close());
  $("#account-open").addEventListener("click", () => {
    const panel = $("#account-panel");
    if (panel) panel.hidden = false;
    setAccountMode("login");
    const nameInput = $("#account-name");
    if (nameInput && !nameInput.value) nameInput.value = state.account?.displayName ?? "";
    $("#account-email")?.focus();
  });
  $("#account-cancel").addEventListener("click", () => {
    const panel = $("#account-panel");
    if (panel) panel.hidden = true;
    setAccountStatus("");
  });
  $("#account-mode-login").addEventListener("click", () => setAccountMode("login"));
  $("#account-mode-register").addEventListener("click", () => setAccountMode("register"));
  $("#account-form").addEventListener("submit", event => {
    event.preventDefault();
    void submitAccount();
  });
  $("#account-logout").addEventListener("click", () => void signOut());
  $("#feedback-open").addEventListener("click", () => {
    const panel = $("#feedback-panel");
    if (panel) panel.hidden = false;
    setFeedbackStatus("");
    $("#feedback-message")?.focus();
  });
  $("#feedback-cancel").addEventListener("click", () => {
    const panel = $("#feedback-panel");
    if (panel) panel.hidden = true;
    setFeedbackStatus("");
  });
  $("#feedback-send").addEventListener("click", () => void submitFeedback());
  $("#leaderboard-filters").addEventListener("click", event => {
    const button = event.target.closest("[data-board]");
    if (!button || button.dataset.board === state.leaderboardBoard) return;
    state.leaderboardBoard = button.dataset.board;
    renderLeaderboard();
    void loadLeaderboard();
  });
  $("#delete-data").addEventListener("click", async () => {
    if (!window.confirm("Delete this player's readings, ratings, achievements, daily history, feedback, and mature confirmation?")) return;
    try {
      await api("/players/me", { method: "DELETE" });
      removeStoredItem(consentKey);
      removeStoredItem(matureEnabledKey);
      removeStoredItem(maturePendingKey);
      removeStoredItem(profileKey);
      removeStoredItem(codexCacheKey);
      removeStoredItem(localFortunesKey);
      removeStoredItem("hand-of-doom-player-id");
      clearSessionToken();
      location.reload();
    } catch {
      setStatus("The server could not be reached. Your stored data was not deleted yet.");
    }
  });
  $("#reset-progress").addEventListener("click", () => {
    if (!window.confirm("Clear this browser's cached profile and codex? Server progress will be restored on reload. Offline-only discoveries will be forgotten.")) return;
    removeStoredItem(profileKey);
    removeStoredItem(codexCacheKey);
    removeStoredItem(localFortunesKey);
    location.reload();
  });
  $("#quest-list").addEventListener("click", event => {
    const button = event.target.closest("[data-claim]");
    if (!button) return;
    claimQuestById(button.dataset.claim, button);
  });
  $("#codex-filters").addEventListener("click", event => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    state.codexFilter = button.dataset.filter;
    renderCodex();
  });
  $("#codex-list").addEventListener("click", event => {
    const button = event.target.closest("[data-favorite-id]");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    void toggleCodexFavorite(button);
  });
  document.addEventListener("click", event => {
    const trigger = event.target.closest("[data-screen]");
    if (!trigger || trigger.classList.contains("screen")) return;
    event.preventDefault();
    showScreen(trigger.dataset.screen);
  });
  document.addEventListener("click", event => {
    const control = event.target.closest("button, a, summary");
    if (control && !control.matches("#sound-toggle, #settings-sound")) audio.play("click");
  }, { capture: true });
  document.addEventListener("pointerdown", () => audio.unlockAudio(), { once: true, capture: true });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    if (state.screen === "scan") showScreen("home");
    if (!$("#consent").hidden) $("#cancel-consent").click();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelVisualEffects();
      if (state.screen === "scan") showScreen("home");
      void flushAnalytics();
    }
  });
  window.addEventListener("pagehide", () => void flushAnalytics());
  window.addEventListener("online", () => {
    void flushAnalytics();
    if (!state.account) {
      void startServerSession()
        .then(session => {
          if (!session) return;
          renderProgressionSurfaces();
          void syncAchievements({ silent: true });
          void loadCodex({ silent: true });
        })
        .catch(() => {});
    }
  });
  window.addEventListener("beforeunload", stopCamera);
  setInterval(() => {
    const previousDate = state.profile.questDate;
    ensureDailyState();
    if (previousDate !== state.profile.questDate) {
      renderHome();
      renderDaily();
    } else {
      renderQuests();
    }
  }, 60000);
}

async function initialize() {
  $("#consent").hidden = true;
  ensureDailyState();
  setSound(state.sound, { persist: false, silent: true });
  $("#mature-toggle").checked = state.matureEnabled;
  initFx($("#fx-canvas"));
  state.codex = loadCachedCodex();
  state.codexLoaded = state.codex.length > 0 || state.localFortunes.length > 0;
  renderHud();
  renderHome();
  renderFavor();
  renderDaily();
  renderAchievements();
  renderCodex();
  renderAccount();
  setAccountMode("login");
  updateSoundButton();
  wakeBackend().catch(() => {});
  try {
    await startServerSession();
    await syncMatureSetting();
    $("#mature-toggle").checked = state.matureEnabled;
    setOfflineNote(false);
    await syncAchievements({ silent: true });
    await loadCodex({ silent: true });
    connectOracleEvents();
    void loadLeaderboard({ silent: true });
  } catch {
    state.codexLoaded = true;
    if (state.matureEnabled) setOfflineNote(true);
    renderCodex();
  }
  renderHud();
  renderHome();
  renderAchievements();
  renderDaily();
}

connectEvents();
initialize();
