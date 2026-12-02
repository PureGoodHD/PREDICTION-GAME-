import assert from "node:assert/strict";
import test from "node:test";
import { classifyFeatures, extractFeatures, movementBetween } from "./features.js";

const sample = { size: 0.4, spread: 0.7, thumb: 0.4, curled: 0.4, fingers: { thumb: 0.4, index: 0.5, middle: 0.5, ring: 0.5, pinky: 0.5 } };

test("feature extraction returns rounded numeric hand values", () => {
  const landmarks = Array.from({ length: 21 }, (_value, index) => ({ x: 0.2 + (index % 5) * 0.08, y: 0.15 + Math.floor(index / 5) * 0.1 }));
  const result = extractFeatures(landmarks);
  assert.deepEqual(Object.keys(result.fingers), ["thumb", "index", "middle", "ring", "pinky"]);
  for (const value of [result.size, result.spread, result.thumb, result.curled, ...Object.values(result.fingers)]) {
    assert.ok(Number.isFinite(value));
    assert.ok(Math.abs(value * 100 - Math.round(value * 100)) < 1e-8);
  }
  assert.throws(() => extractFeatures([]), /landmark set/);
});

test("category classification uses the five server-mirrored thresholds", () => {
  assert.equal(classifyFeatures({ ...sample, size: 0.1 }), "small");
  assert.equal(classifyFeatures({ ...sample, curled: 0.8 }), "fist");
  assert.equal(classifyFeatures({ ...sample, spread: 1.2 }), "wide");
  assert.equal(classifyFeatures({ ...sample, thumb: 0.7 }), "thumb");
  assert.equal(classifyFeatures(sample), "balanced");
});

test("movement measurement detects a stable hand and a changed hand", () => {
  const still = Array.from({ length: 21 }, (_value, index) => ({ x: index / 30, y: index / 40 }));
  const moved = still.map(point => ({ x: point.x + 0.2, y: point.y }));
  assert.equal(movementBetween(still, still.map(point => ({ ...point }))), 0);
  assert.ok(movementBetween(still, moved) > 0.045);
});
