import assert from "node:assert/strict";
import test from "node:test";
import { defaultProfile, normalizeProfile } from "./progression.js";
import { mergeServerProgression } from "./server-progress.js";

function serverProgression(overrides = {}) {
  return {
    version: 2,
    xp: 240,
    shards: 9,
    favor: 61,
    streak: 4,
    lastReadDate: "2026-12-06",
    dailyStreak: 3,
    dailyClaimedDate: "2026-12-06",
    questDate: "2026-12-06",
    quests: [
      {
        id: "reading",
        target: 1,
        progress: 1,
        claimed: true,
        notified: true,
        date: "2026-12-06"
      }
    ],
    stats: {
      readings: 12,
      argues: 2,
      accepts: 3,
      rerolls: 1,
      camera: 4,
      daily: 3,
      newFortunes: 8,
      collected: 10,
      categories: { wide: 4, balanced: 8 },
      goldenRerolls: 5,
      shares: 4
    },
    earnedAchievements: ["first_reading", "collect_wide"],
    achievementsInitialized: true,
    ...overrides
  };
}

test("server progression replaces authoritative scores", () => {
  const local = normalizeProfile({
    ...defaultProfile(),
    xp: 10,
    shards: 1,
    favor: 50,
    seen: ["local:one", "server:two"],
    stats: { ...defaultProfile().stats, goldenRerolls: 2, shares: 1 }
  });
  const merged = mergeServerProgression(local, serverProgression());

  assert.equal(merged.xp, 240);
  assert.equal(merged.shards, 9);
  assert.equal(merged.favor, 61);
  assert.equal(merged.streak, 4);
  assert.equal(merged.dailyStreak, 3);
  assert.equal(merged.stats.readings, 12);
  assert.equal(merged.stats.camera, 4);
  assert.equal(merged.stats.collected, 10);
  assert.equal(merged.stats.goldenRerolls, 5);
  assert.equal(merged.stats.shares, 4);
  assert.deepEqual(merged.seen, ["local:one", "server:two"]);
  assert.deepEqual(merged.earnedAchievements, ["collect_wide", "first_reading"]);
  assert.equal(merged.quests.length, 1);
  assert.equal(merged.quests[0].claimed, true);
  assert.equal(merged.quests[0].title, "Open the veil");
});

test("server categories merge without discarding offline discoveries", () => {
  const local = normalizeProfile({
    stats: {
      ...defaultProfile().stats,
      categories: { thumb: 2, wide: 1 }
    }
  });
  const merged = mergeServerProgression(local, serverProgression());

  assert.equal(merged.stats.categories.wide, 4);
  assert.equal(merged.stats.categories.thumb, 2);
  assert.equal(merged.stats.categories.balanced, 8);
});

test("missing progression leaves the local profile untouched", () => {
  const local = normalizeProfile({ xp: 42 });
  assert.equal(mergeServerProgression(local, null), local);
  assert.equal(mergeServerProgression(local, undefined), local);
});

test("partial server responses keep local values they do not include", () => {
  const local = normalizeProfile({
    xp: 42,
    shards: 4,
    stats: { ...defaultProfile().stats, readings: 2, shares: 3 }
  });
  const merged = mergeServerProgression(local, { xp: 50, quests: [], stats: { readings: 5 } });

  assert.equal(merged.xp, 50);
  assert.equal(merged.shards, 4);
  assert.equal(merged.stats.readings, 5);
  assert.equal(merged.stats.shares, 3);
  assert.equal(merged.quests.length, 0);
});
