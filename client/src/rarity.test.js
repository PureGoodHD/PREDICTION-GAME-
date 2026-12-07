import assert from "node:assert/strict";
import test from "node:test";
import { hashString, rarityById, rarityFor, rarityForFortune, RARITY_TIERS, starString } from "./rarity.js";

test("rarity hashing is deterministic and seed-sensitive", () => {
  assert.equal(hashString("palm"), hashString("palm"));
  assert.notEqual(hashString("palm"), hashString("palm "));
  const first = rarityFor("reading:1");
  const second = rarityFor("reading:1");
  assert.equal(first.id, second.id);
  assert.ok(RARITY_TIERS.some(tier => tier.id === first.id));
});

test("rarity floors can guarantee a minimum tier", () => {
  for (let index = 0; index < 40; index += 1) {
    const tier = rarityFor(`guaranteed:${index}`, { minTier: "rare" });
    assert.ok(RARITY_TIERS.indexOf(tier) >= RARITY_TIERS.findIndex(candidate => candidate.id === "rare"));
  }
  const mythic = rarityFor("anything", { minTier: "mythic" });
  assert.equal(mythic.id, "mythic");
});

test("rarity tiers carry display metadata and fortune rarity is stable", () => {
  assert.equal(RARITY_TIERS.reduce((sum, tier) => sum + tier.weight, 0), 100);
  assert.equal(rarityById("epic").stars, 4);
  assert.equal(rarityById("nonsense").id, "common");
  assert.equal(starString(rarityById("rare")), "★★★☆☆");
  const fortune = { id: 42, opening: "A stable omen." };
  assert.equal(rarityForFortune(fortune).id, rarityForFortune({ ...fortune }).id);
});
