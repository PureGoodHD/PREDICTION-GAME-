export const RARITY_TIERS = Object.freeze([
  { id: "common", name: "Common", stars: 1, weight: 46, xp: 0, shards: 0, color: "#b9b2a7" },
  { id: "uncommon", name: "Uncommon", stars: 2, weight: 27, xp: 12, shards: 0, color: "#7fd6a4" },
  { id: "rare", name: "Rare", stars: 3, weight: 16, xp: 30, shards: 1, color: "#6cc4ff" },
  { id: "epic", name: "Epic", stars: 4, weight: 8, xp: 65, shards: 2, color: "#c39bff" },
  { id: "mythic", name: "Mythic", stars: 5, weight: 3, xp: 120, shards: 4, color: "#ffd166" }
]);

const RARITY_BY_ID = Object.freeze(Object.fromEntries(RARITY_TIERS.map(tier => [tier.id, tier])));

export function rarityById(id) {
  return RARITY_BY_ID[id] ?? RARITY_TIERS[0];
}

export function hashString(value) {
  let hash = 2166136261;
  const text = String(value ?? "");
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function rarityFor(seed, { minTier = null } = {}) {
  const roll = hashString(seed) % 100;
  let cumulative = 0;
  let tier = RARITY_TIERS[RARITY_TIERS.length - 1];
  for (const candidate of RARITY_TIERS) {
    cumulative += candidate.weight;
    if (roll < cumulative) {
      tier = candidate;
      break;
    }
  }
  if (minTier) {
    const floor = RARITY_TIERS.findIndex(candidate => candidate.id === minTier);
    const current = RARITY_TIERS.indexOf(tier);
    if (floor >= 0 && current < floor) tier = RARITY_TIERS[floor];
  }
  return tier;
}

export function rarityForFortune(fortune) {
  const key = fortune?.id !== undefined && fortune?.id !== null ? `fortune:${fortune.id}` : `fortune:${fortune?.opening ?? "unknown"}`;
  return rarityFor(key);
}

export function starString(tier, { empty = true } = {}) {
  const stars = Math.max(0, Math.min(5, Number(tier?.stars) || 0));
  return "★".repeat(stars) + (empty ? "☆".repeat(5 - stars) : "");
}
