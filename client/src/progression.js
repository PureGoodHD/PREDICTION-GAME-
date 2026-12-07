import { hashString } from "./rarity.js";

export const MAX_LEVEL = 40;
export const LEVEL_UP_SHARDS = 2;

export const RANKS = Object.freeze([
  { level: 1, name: "Palm Curious", sigil: "✋", blurb: "You looked. That is most of the job." },
  { level: 3, name: "Rune Dabbler", sigil: "✦", blurb: "Small symbols, large confidence." },
  { level: 5, name: "Omen Apprentice", sigil: "☾", blurb: "The moon has your number now." },
  { level: 8, name: "Hand Whisperer", sigil: "✧", blurb: "You speak fluent knuckle." },
  { level: 12, name: "Doom Prophet", sigil: "◉", blurb: "Your predictions are legally ominous." },
  { level: 16, name: "Cosmic Menace", sigil: "☄", blurb: "The stars have filed a complaint." },
  { level: 21, name: "Certified Oracle", sigil: "♛", blurb: "The certificate is imaginary but framed." },
  { level: 27, name: "Fate Itself", sigil: "∞", blurb: "Please stop reading your own palm." }
]);

export const QUEST_POOL = Object.freeze([
  { id: "reading", icon: "✦", title: "Open the veil", blurb: "Receive one reading.", target: 1, event: "reading", xp: 30, shards: 3 },
  { id: "camera", icon: "◉", title: "Face the lens", blurb: "Get a reading with the camera.", target: 1, event: "camera", xp: 45, shards: 5 },
  { id: "argue", icon: "⚡", title: "Talk back", blurb: "Argue with the oracle once.", target: 1, event: "argue", xp: 25, shards: 2 },
  { id: "accept", icon: "♡", title: "Surrender", blurb: "Accept two fortunes.", target: 2, event: "accept", xp: 35, shards: 3 },
  { id: "discover", icon: "✧", title: "New to you", blurb: "Discover two new fortunes.", target: 2, event: "newFortune", xp: 50, shards: 5 },
  { id: "reroll", icon: "↻", title: "Not that one", blurb: "Reroll two readings.", target: 2, event: "reroll", xp: 30, shards: 3 },
  { id: "daily", icon: "☀", title: "Daily devotion", blurb: "Claim today's omen.", target: 1, event: "daily", xp: 40, shards: 4 },
  { id: "share", icon: "↗", title: "Spread the doom", blurb: "Make a share card.", target: 1, event: "share", xp: 30, shards: 3 }
]);

export const ACHIEVEMENT_DEFS = Object.freeze([
  { id: "first_reading", name: "Palm Pilot", description: "Receive your first reading.", icon: "✋", metric: "readings", target: 1 },
  { id: "argue_five", name: "Appeals Department", description: "Argue with five fortunes.", icon: "⚡", metric: "argues", target: 5 },
  { id: "accept_five", name: "Fine, I Accept", description: "Accept five fortunes.", icon: "♡", metric: "accepts", target: 5 },
  { id: "collect_wide", name: "Open Spaces", description: "Collect a wide-hand fortune.", icon: "↔", metric: "category:wide", target: 1 },
  { id: "collect_thumb", name: "Thumbs Up-ish", description: "Collect a thumb fortune.", icon: "☝", metric: "category:thumb", target: 1 },
  { id: "collect_fist", name: "Steady Resolve", description: "Collect a fist fortune.", icon: "✊", metric: "category:fist", target: 1 },
  { id: "collect_small", name: "Small Wonders", description: "Collect a small-hand fortune.", icon: "·", metric: "category:small", target: 1 },
  { id: "collect_balanced", name: "Even Keel", description: "Collect a balanced-hand fortune.", icon: "⚖", metric: "category:balanced", target: 1 },
  { id: "first_daily", name: "Daily Omen", description: "Claim your first daily reading.", icon: "☀", metric: "daily", target: 1 },
  { id: "streak_seven", name: "Calendar Menace", description: "Keep a seven-day reading streak.", icon: "🔥", metric: "dailyStreak", target: 7 },
  { id: "reroll_five", name: "Again, But Worse", description: "Reroll five readings.", icon: "↻", metric: "rerolls", target: 5 },
  { id: "golden_first", name: "Gilded Grip", description: "Spend fate shards on a golden reroll.", icon: "✦", metric: "goldenRerolls", target: 1 },
  { id: "collector_ten", name: "Cabinet of Curiosities", description: "Collect ten distinct fortunes.", icon: "▣", metric: "collected", target: 10 },
  { id: "collector_twentyfive", name: "Archivist of Doom", description: "Collect twenty-five distinct fortunes.", icon: "▤", metric: "collected", target: 25 },
  { id: "share_first", name: "Bad News Travels", description: "Make your first share card.", icon: "↗", metric: "shares", target: 1 },
  { id: "level_ten", name: "Double Digits", description: "Reach level ten.", icon: "✧", metric: "level", target: 10 }
]);

const CATEGORIES = ["wide", "thumb", "fist", "small", "balanced"];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function nonNegativeInt(value) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function nonNegativeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : fallback;
}

export function xpToNext(level) {
  const safeLevel = clamp(Math.floor(Number(level) || 1), 1, MAX_LEVEL);
  return 90 + (safeLevel - 1) * 60;
}

export function levelFromXp(xp) {
  const total = nonNegativeInt(xp);
  let level = 1;
  let spent = 0;
  while (level < MAX_LEVEL) {
    const needed = xpToNext(level);
    if (total - spent < needed) break;
    spent += needed;
    level += 1;
  }
  const needed = xpToNext(level);
  const into = level >= MAX_LEVEL ? needed : Math.min(needed, total - spent);
  return {
    level,
    xp: total,
    into,
    needed,
    percent: level >= MAX_LEVEL ? 100 : Math.round((into / needed) * 100),
    spent
  };
}

export function rankForLevel(level) {
  let rank = RANKS[0];
  for (const candidate of RANKS) {
    if (level >= candidate.level) rank = candidate;
  }
  return rank;
}

export function nextRank(level) {
  return RANKS.find(candidate => candidate.level > level) ?? null;
}

export function readingReward({ rarityXp = 0, rarityShards = 0, isNew = false, streak = 0, source = "scan" } = {}) {
  const camera = source === "camera";
  const xp = 18 + nonNegativeInt(rarityXp) + (isNew ? 12 : 0) + Math.min(15, nonNegativeInt(streak) * 2) + (camera ? 8 : 0);
  const shards = 1 + nonNegativeInt(rarityShards) + (isNew ? 1 : 0) + (camera ? 1 : 0);
  return { xp, shards };
}

export function actionReward(action) {
  const rewards = {
    accept: { xp: 6, shards: 0, favor: 6 },
    argue: { xp: 5, shards: 0, favor: -5 },
    reroll: { xp: 2, shards: 0, favor: -2 },
    golden: { xp: 0, shards: 0, favor: -3 }
  };
  return rewards[action] ? { ...rewards[action] } : null;
}

export function dailyReward(streak) {
  const safeStreak = Math.max(1, nonNegativeInt(streak));
  return {
    xp: 20 + Math.min(40, safeStreak * 4),
    shards: 2 + Math.min(6, Math.floor(safeStreak / 2))
  };
}

export function dayKey(date = new Date()) {
  return new Date(date).toISOString().slice(0, 10);
}

export function isYesterday(previousKey, currentKey) {
  if (!previousKey || !currentKey) return false;
  const previous = new Date(`${previousKey}T00:00:00Z`).getTime();
  const current = new Date(`${currentKey}T00:00:00Z`).getTime();
  return Number.isFinite(previous) && Number.isFinite(current) && current - previous === 86400000;
}

export function updateStreak({ streak = 0, lastDate = null } = {}, today = dayKey()) {
  if (lastDate === today) {
    return { streak: Math.max(1, nonNegativeInt(streak)), lastDate: today, advanced: false };
  }
  return {
    streak: isYesterday(lastDate, today) ? nonNegativeInt(streak) + 1 : 1,
    lastDate: today,
    advanced: true
  };
}

export function adjustFavor(favor, delta) {
  return clamp(Math.round(nonNegativeNumber(favor, 50) + Number(delta || 0)), 0, 100);
}

export function favorBand(favor) {
  const value = clamp(Math.round(nonNegativeNumber(favor, 50)), 0, 100);
  if (value >= 85) {
    return {
      id: "radiant",
      label: "Radiant",
      lines: [
        "You could palm-read a brick and it would thank you.",
        "The oracle has framed your last reading. It is being modest about the frame.",
        "The stars are behaving. This is suspicious, but enjoy it."
      ]
    };
  }
  if (value >= 65) {
    return {
      id: "warm",
      label: "Warm",
      lines: [
        "The oracle has decided you are one of its favorite little mortals.",
        "Your hand is giving main-character energy, and the oracle is taking notes.",
        "A pleasant omen is hovering nearby, pretending it was not waiting for you."
      ]
    };
  }
  if (value >= 40) {
    return {
      id: "neutral",
      label: "Neutral",
      lines: [
        "The oracle is watching with the enthusiasm of a cat near a closed door.",
        "Your destiny is technically in progress.",
        "The cosmos has reviewed your file and requested a snack."
      ]
    };
  }
  if (value >= 20) {
    return {
      id: "sour",
      label: "Sour",
      lines: [
        "The oracle has started taking your objections personally.",
        "Your palm is fine. Your attitude has been noted.",
        "The stars are still willing to help, but they want an apology."
      ]
    };
  }
  return {
    id: "hostile",
    label: "Hostile",
    lines: [
      "The oracle is composing a strongly worded omen about you.",
      "Your next prediction may arrive in an unmarked envelope.",
      "The cosmos has muted you, but is still reading the messages."
    ]
  };
}

export function createDailyQuests(date = dayKey()) {
  const pool = [...QUEST_POOL];
  const chosen = [];
  let seed = hashString(`quests:${date}`);
  while (chosen.length < 3 && pool.length) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const index = seed % pool.length;
    chosen.push(pool.splice(index, 1)[0]);
  }
  return chosen.map(quest => ({ ...quest, progress: 0, claimed: false, notified: false, date }));
}

export function applyQuestEvent(quests, event, amount = 1) {
  const completed = [];
  const step = Math.max(0, Math.floor(Number(amount) || 0));
  const next = (Array.isArray(quests) ? quests : []).map(quest => {
    if (quest.claimed || quest.event !== event || quest.progress >= quest.target) return quest;
    const progress = Math.min(quest.target, Math.max(0, Number(quest.progress) || 0) + step);
    const updated = { ...quest, progress };
    if (progress >= quest.target && !quest.claimed) completed.push(updated);
    return updated;
  });
  return { quests: next, completed };
}

export function claimQuest(quests, id) {
  let reward = null;
  const next = (Array.isArray(quests) ? quests : []).map(quest => {
    if (quest.id !== id || quest.claimed || quest.progress < quest.target) return quest;
    reward = { xp: quest.xp, shards: quest.shards, title: quest.title, icon: quest.icon };
    return { ...quest, claimed: true };
  });
  return reward ? { quests: next, reward } : null;
}

export function achievementProgress(definition, stats = {}) {
  let current = 0;
  if (definition.metric.startsWith("category:")) {
    const category = definition.metric.slice("category:".length);
    current = stats.categories?.[category] ? 1 : 0;
  } else {
    current = Number(stats[definition.metric] ?? 0);
  }
  const safeCurrent = Math.min(definition.target, Math.max(0, Number.isFinite(current) ? current : 0));
  return {
    current: safeCurrent,
    target: definition.target,
    percent: Math.min(100, Math.round((safeCurrent / definition.target) * 100)),
    done: safeCurrent >= definition.target
  };
}

export function defaultProfile() {
  return {
    version: 2,
    xp: 0,
    shards: 0,
    favor: 50,
    streak: 0,
    lastReadDate: null,
    dailyStreak: 0,
    dailyClaimedDate: null,
    questDate: null,
    quests: [],
    seen: [],
    stats: {
      readings: 0,
      argues: 0,
      accepts: 0,
      rerolls: 0,
      camera: 0,
      daily: 0,
      newFortunes: 0,
      collected: 0,
      goldenRerolls: 0,
      shares: 0,
      categories: {}
    },
    earnedAchievements: [],
    achievementsInitialized: false
  };
}

export function normalizeProfile(raw, today = dayKey()) {
  const base = defaultProfile();
  const value = raw && typeof raw === "object" ? raw : {};
  const stats = value.stats && typeof value.stats === "object" ? value.stats : {};
  const rawCategories = stats.categories && typeof stats.categories === "object" ? stats.categories : {};
  const categories = {};
  for (const category of CATEGORIES) {
    if (nonNegativeInt(rawCategories[category]) > 0) categories[category] = nonNegativeInt(rawCategories[category]);
  }
  const quests = value.questDate === today && Array.isArray(value.quests)
    ? value.quests.map(quest => {
      const definition = QUEST_POOL.find(candidate => candidate.id === quest?.id);
      if (!definition) return null;
      return {
        ...definition,
        progress: clamp(nonNegativeInt(quest.progress), 0, definition.target),
        claimed: Boolean(quest.claimed),
        notified: Boolean(quest.notified),
        date: today
      };
    }).filter(Boolean)
    : [];
  return {
    ...base,
    xp: nonNegativeInt(value.xp),
    shards: nonNegativeInt(value.shards),
    favor: clamp(Math.round(nonNegativeNumber(value.favor, 50)), 0, 100),
    streak: nonNegativeInt(value.streak),
    lastReadDate: typeof value.lastReadDate === "string" ? value.lastReadDate : null,
    dailyStreak: nonNegativeInt(value.dailyStreak),
    dailyClaimedDate: typeof value.dailyClaimedDate === "string" ? value.dailyClaimedDate : null,
    questDate: typeof value.questDate === "string" ? value.questDate : null,
    quests,
    seen: Array.isArray(value.seen) ? [...new Set(value.seen.filter(item => typeof item === "string"))].slice(-1000) : [],
    stats: {
      readings: nonNegativeInt(stats.readings),
      argues: nonNegativeInt(stats.argues),
      accepts: nonNegativeInt(stats.accepts),
      rerolls: nonNegativeInt(stats.rerolls),
      camera: nonNegativeInt(stats.camera),
      daily: nonNegativeInt(stats.daily),
      newFortunes: nonNegativeInt(stats.newFortunes),
      collected: nonNegativeInt(stats.collected),
      goldenRerolls: nonNegativeInt(stats.goldenRerolls),
      shares: nonNegativeInt(stats.shares),
      categories
    },
    earnedAchievements: Array.isArray(value.earnedAchievements)
      ? [...new Set(value.earnedAchievements.filter(item => typeof item === "string"))]
      : [],
    achievementsInitialized: Boolean(value.achievementsInitialized)
  };
}
