import { QUEST_POOL, defaultProfile } from "./progression.js";

const CATEGORIES = ["wide", "thumb", "fist", "small", "balanced"];

function nonNegativeInt(value, fallback = 0) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) && number >= 0 ? number : fallback;
}

function boundedInt(value, min, max, fallback) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback;
}

function dateKey(value) {
  if (typeof value !== "string") return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match ? match[1] : null;
}

function questFromServer(quest, fallbackDate) {
  if (!quest || typeof quest !== "object" || typeof quest.id !== "string") return null;
  const definition = QUEST_POOL.find(candidate => candidate.id === quest.id);
  const target = nonNegativeInt(quest.target, definition?.target ?? 1) || 1;
  return {
    id: quest.id,
    icon: typeof quest.icon === "string" ? quest.icon : definition?.icon ?? "✦",
    title: typeof quest.title === "string" ? quest.title : definition?.title ?? "Unknown contract",
    blurb: typeof quest.blurb === "string" ? quest.blurb : definition?.blurb ?? "",
    target,
    event: typeof quest.event === "string" ? quest.event : definition?.event ?? "reading",
    xp: nonNegativeInt(quest.xp, definition?.xp ?? 0),
    shards: nonNegativeInt(quest.shards, definition?.shards ?? 0),
    progress: boundedInt(quest.progress, 0, target, 0),
    claimed: Boolean(quest.claimed),
    notified: Boolean(quest.notified),
    date: dateKey(quest.date) ?? fallbackDate
  };
}

export function mergeServerProgression(profile, progression) {
  if (!progression || typeof progression !== "object") return profile;
  const base = profile && typeof profile === "object" ? profile : defaultProfile();
  const stats = progression.stats && typeof progression.stats === "object" ? progression.stats : null;
  const questDate = dateKey(progression.questDate) ?? dateKey(progression.quests?.[0]?.date) ?? base.questDate ?? null;
  const quests = Array.isArray(progression.quests)
    ? progression.quests.map(quest => questFromServer(quest, questDate)).filter(Boolean)
    : base.quests ?? [];

  const nextCategories = { ...(base.stats?.categories ?? {}) };
  if (stats?.categories && typeof stats.categories === "object") {
    for (const category of CATEGORIES) {
      const count = nonNegativeInt(stats.categories[category], 0);
      if (count > 0) nextCategories[category] = Math.max(nonNegativeInt(nextCategories[category], 0), count);
    }
  }

  const earned = new Set(Array.isArray(base.earnedAchievements) ? base.earnedAchievements : []);
  for (const id of Array.isArray(progression.earnedAchievements) ? progression.earnedAchievements : []) {
    if (typeof id === "string") earned.add(id);
  }

  return {
    ...base,
    version: nonNegativeInt(progression.version, base.version ?? 2),
    xp: nonNegativeInt(progression.xp, base.xp ?? 0),
    shards: nonNegativeInt(progression.shards, base.shards ?? 0),
    favor: boundedInt(progression.favor, 0, 100, base.favor ?? 50),
    streak: nonNegativeInt(progression.streak, base.streak ?? 0),
    lastReadDate: dateKey(progression.lastReadDate) ?? base.lastReadDate ?? null,
    dailyStreak: nonNegativeInt(progression.dailyStreak, base.dailyStreak ?? 0),
    dailyClaimedDate: dateKey(progression.dailyClaimedDate) ?? base.dailyClaimedDate ?? null,
    questDate,
    quests: quests.length ? quests : base.quests ?? [],
    seen: Array.isArray(base.seen) ? [...new Set(base.seen)] : [],
    stats: {
      readings: nonNegativeInt(stats?.readings, base.stats?.readings ?? 0),
      argues: nonNegativeInt(stats?.argues, base.stats?.argues ?? 0),
      accepts: nonNegativeInt(stats?.accepts, base.stats?.accepts ?? 0),
      rerolls: nonNegativeInt(stats?.rerolls, base.stats?.rerolls ?? 0),
      camera: nonNegativeInt(stats?.camera, base.stats?.camera ?? 0),
      daily: nonNegativeInt(stats?.daily, base.stats?.daily ?? 0),
      newFortunes: nonNegativeInt(stats?.newFortunes, base.stats?.newFortunes ?? 0),
      collected: nonNegativeInt(stats?.collected, base.stats?.collected ?? 0),
      goldenRerolls: nonNegativeInt(stats?.goldenRerolls, base.stats?.goldenRerolls ?? 0),
      shares: nonNegativeInt(stats?.shares, base.stats?.shares ?? 0),
      categories: nextCategories
    },
    earnedAchievements: [...earned].sort(),
    achievementsInitialized: progression.achievementsInitialized ?? true
  };
}
