import { HAND_CONFIG } from "./config.js";

const fingerNames = ["thumb", "index", "middle", "ring", "pinky"];
const tipIndexes = [4, 8, 12, 16, 20];
const pipIndexes = [3, 6, 10, 14, 18];

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function round(value) {
  return Math.round(value * 100) / 100;
}

export function extractFeatures(landmarks) {
  if (!Array.isArray(landmarks) || landmarks.length < 21) throw new Error("A complete hand landmark set is required");
  const wrist = landmarks[0];
  const palmSize = Math.max(0.001, distance(wrist, landmarks[9]));
  const fingers = Object.fromEntries(fingerNames.map((name, index) => {
    const tipDistance = distance(wrist, landmarks[tipIndexes[index]]);
    const pipDistance = distance(wrist, landmarks[pipIndexes[index]]);
    const extension = clamp((tipDistance / Math.max(0.001, pipDistance) - 1) / 0.7, 0, 1);
    return [name, round(extension)];
  }));
  const size = clamp(palmSize * 2, 0, 1);
  const spread = distance(landmarks[8], landmarks[20]) / palmSize;
  const thumb = fingers.thumb;
  const curled = 1 - (fingers.index + fingers.middle + fingers.ring + fingers.pinky) / 4;
  return {
    size: round(size),
    spread: round(clamp(spread, 0, 4)),
    thumb: round(thumb),
    curled: round(clamp(curled, 0, 1)),
    fingers
  };
}

export function classifyFeatures(features) {
  const thresholds = HAND_CONFIG.thresholds;
  if (features.size <= thresholds.smallSize) return "small";
  if (features.curled >= thresholds.fistCurl) return "fist";
  if (features.spread >= thresholds.wideSpread && features.size >= thresholds.wideMinSize) return "wide";
  if (features.thumb >= thresholds.thumbExtension) return "thumb";
  return "balanced";
}

export function movementBetween(previous, current) {
  if (!previous || !current) return Infinity;
  const indexes = [0, 4, 8, 12, 16, 20];
  return indexes.reduce((sum, index) => sum + distance(previous[index], current[index]), 0) / indexes.length;
}
