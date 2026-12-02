import assert from "node:assert/strict";
import test from "node:test";
import { categoryForFeatures, getAllowedFortunes } from "../src/fortune-service.js";

const features = { size: 0.4, spread: 0.7, thumb: 0.4, curled: 0.4 };

test("server category classification covers the same five categories", () => {
  assert.equal(categoryForFeatures({ ...features, size: 0.1 }), "small");
  assert.equal(categoryForFeatures({ ...features, curled: 0.8 }), "fist");
  assert.equal(categoryForFeatures({ ...features, spread: 1.2 }), "wide");
  assert.equal(categoryForFeatures({ ...features, thumb: 0.7 }), "thumb");
  assert.equal(categoryForFeatures(features), "balanced");
});

test("selection avoids previous fortunes first and keeps mature rows out when disabled", async () => {
  const queries = [];
  const defaultFortune = { id: 5, category: "balanced", weight: 1, mature: false };
  const matureFortune = { id: 15, category: "balanced", weight: 1, mature: true };
  const db = {
    async query(sql, values) {
      queries.push({ sql, values });
      if (sql.includes("NOT EXISTS")) return { rows: [] };
      return { rows: [defaultFortune, matureFortune].filter(row => values[1] || !row.mature) };
    }
  };
  const rows = await getAllowedFortunes(db, { playerId: "player", category: "balanced", matureAllowed: false });
  assert.equal(queries.length, 2);
  assert.match(queries[0].sql, /NOT EXISTS/);
  assert.deepEqual(queries[0].values, ["balanced", false, "player"]);
  assert.deepEqual(rows.map(row => row.id), [5]);
});
