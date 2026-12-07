import assert from "node:assert/strict";
import test from "node:test";
import {
  ACHIEVEMENT_DEFS,
  achievementProgress,
  actionReward,
  adjustFavor,
  applyQuestEvent,
  claimQuest,
  createDailyQuests,
  dailyReward,
  dayKey,
  defaultProfile,
  favorBand,
  isYesterday,
  levelFromXp,
  MAX_LEVEL,
  nextRank,
  normalizeProfile,
  rankForLevel,
  readingReward,
  updateStreak,
  xpToNext
} from "./progression.js";

test("level curve is monotonic and ranks advance with level", () => {
  let previous = 0;
  for (let level = 1; level < MAX_LEVEL; level += 1) {
    const needed = xpToNext(level);
    assert.ok(needed > previous);
    previous = needed;
  }
  assert.equal(levelFromXp(0).level, 1);
  assert.equal(levelFromXp(xpToNext(1)).level, 2);
  assert.equal(levelFromXp(xpToNext(1) + xpToNext(2)).level, 3);
  assert.equal(rankForLevel(1).name, "Palm Curious");
  assert.equal(rankForLevel(8).name, "Hand Whisperer");
  assert.equal(nextRank(1).name, "Rune Dabbler");
});

test("reading rewards pay more for rarity, discoveries, streaks, and camera readings", () => {
  const basic = readingReward();
  const rich = readingReward({ rarityXp: 65, rarityShards: 2, isNew: true, streak: 4, source: "camera" });
  assert.ok(rich.xp > basic.xp);
  assert.ok(rich.shards > basic.shards);
  assert.equal(basic.xp, 18);
  assert.equal(basic.shards, 1);
  assert.deepEqual(actionReward("accept"), { xp: 6, shards: 0, favor: 6 });
  assert.equal(actionReward("argue").favor, -5);
  assert.equal(actionReward("unknown"), null);
});

test("daily rewards and favor stay inside their bounds", () => {
  assert.ok(dailyReward(7).xp > dailyReward(1).xp);
  assert.equal(adjustFavor(50, 500), 100);
  assert.equal(adjustFavor(50, -500), 0);
  assert.equal(favorBand(90).id, "radiant");
  assert.equal(favorBand(50).id, "neutral");
  assert.equal(favorBand(5).id, "hostile");
});

test("streaks advance once per day and reset after a gap", () => {
  assert.equal(isYesterday("2026-01-01", "2026-01-02"), true);
  assert.equal(isYesterday("2026-01-01", "2026-01-03"), false);
  assert.deepEqual(updateStreak({ streak: 3, lastDate: "2026-01-01" }, "2026-01-02"), { streak: 4, lastDate: "2026-01-02", advanced: true });
  assert.deepEqual(updateStreak({ streak: 3, lastDate: "2026-01-02" }, "2026-01-02"), { streak: 3, lastDate: "2026-01-02", advanced: false });
  assert.deepEqual(updateStreak({ streak: 3, lastDate: "2026-01-01" }, "2026-01-05"), { streak: 1, lastDate: "2026-01-05", advanced: true });
});

test("daily quests are deterministic, unique, and claimable only when complete", () => {
  const quests = createDailyQuests("2026-12-06");
  assert.equal(quests.length, 3);
  assert.equal(new Set(quests.map(quest => quest.id)).size, 3);
  assert.deepEqual(createDailyQuests("2026-12-06").map(quest => quest.id), quests.map(quest => quest.id));
  assert.equal(claimQuest(quests, quests[0].id), null);
  const updated = applyQuestEvent(quests, quests[0].event, 99);
  assert.equal(updated.quests[0].progress, updated.quests[0].target);
  assert.ok(updated.completed.length >= 1);
  const claimed = claimQuest(updated.quests, updated.quests[0].id);
  assert.ok(claimed.reward.xp > 0);
  assert.equal(claimed.quests[0].claimed, true);
  assert.equal(claimQuest(claimed.quests, claimed.quests[0].id), null);
});

test("achievement progress understands counters and hand categories", () => {
  const first = ACHIEVEMENT_DEFS.find(item => item.id === "first_reading");
  const wide = ACHIEVEMENT_DEFS.find(item => item.id === "collect_wide");
  assert.deepEqual(achievementProgress(first, { readings: 1 }), { current: 1, target: 1, percent: 100, done: true });
  assert.equal(achievementProgress(first, { readings: 0 }).percent, 0);
  assert.equal(achievementProgress(wide, { categories: { wide: 2 } }).done, true);
  assert.equal(achievementProgress(wide, { categories: {} }).done, false);
});

test("profile normalization repairs missing, hostile, and stale values", () => {
  const empty = normalizeProfile(null, "2026-12-06");
  assert.equal(empty.version, 2);
  assert.equal(empty.favor, 50);
  assert.equal(empty.quests.length, 0);
  const restored = normalizeProfile({
    xp: 123.9,
    shards: -4,
    favor: 250,
    stats: { readings: 2, categories: { wide: 1, nonsense: 4 } },
    quests: [{ id: "reading", progress: 999, claimed: false }],
    questDate: "2026-12-06"
  }, "2026-12-06");
  assert.equal(restored.xp, 123);
  assert.equal(restored.shards, 0);
  assert.equal(restored.favor, 100);
  assert.equal(restored.quests.length, 1);
  assert.equal(restored.quests[0].progress, 1);
  assert.deepEqual(restored.stats.categories, { wide: 1 });
  assert.deepEqual(normalizeProfile(defaultProfile(), "2026-12-06"), defaultProfile());
  assert.equal(dayKey(new Date("2026-12-06T23:59:59Z")), "2026-12-06");
});
