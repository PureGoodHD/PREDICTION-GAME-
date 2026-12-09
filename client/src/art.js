export const HAND_ART = Object.freeze({
  wide: "/art/hand-wide.jpg",
  thumb: "/art/hand-thumb.jpg",
  fist: "/art/hand-fist.jpg"
});

export const RARITY_ART = Object.freeze({
  common: "/art/rarity-common.jpg",
  uncommon: "/art/rarity-uncommon.jpg"
});

export const RANK_ART = Object.freeze({
  1: "/art/rank-1.jpg",
  3: "/art/rank-3.jpg",
  12: "/art/rank-12.jpg",
  16: "/art/rank-16.jpg"
});

export function handArtFor(category) {
  return HAND_ART[String(category ?? "").toLowerCase()] ?? null;
}

export function rarityArtFor(tierId) {
  return RARITY_ART[String(tierId ?? "").toLowerCase()] ?? null;
}

export function rankArtFor(level) {
  return RANK_ART[Number(level)] ?? null;
}
