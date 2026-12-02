export const categories = ["wide", "thumb", "fist", "small", "balanced"];

export const categoryThresholds = Object.freeze({
  wide: { spread: 0.95, minSize: 0.18 },
  thumb: { thumb: 0.62, minSize: 0.12 },
  fist: { curled: 0.72, maxSize: 0.7 },
  small: { maxSize: 0.17 },
  balanced: {}
});

export function classifyFeatures(features) {
  if (features.size <= categoryThresholds.small.maxSize) return "small";
  if (features.curled >= categoryThresholds.fist.curled) return "fist";
  if (features.spread >= categoryThresholds.wide.spread && features.size >= categoryThresholds.wide.minSize) return "wide";
  if (features.thumb >= categoryThresholds.thumb.thumb) return "thumb";
  return "balanced";
}
