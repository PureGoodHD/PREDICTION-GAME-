export const HAND_CONFIG = Object.freeze({
  holdMs: 3000,
  movementLimit: 0.045,
  movementSamples: 21,
  thresholds: Object.freeze({
    smallSize: 0.17,
    wideSpread: 0.95,
    wideMinSize: 0.18,
    thumbExtension: 0.62,
    fistCurl: 0.72
  })
});

export const CATEGORY_NAMES = Object.freeze(["wide", "thumb", "fist", "small", "balanced"]);
