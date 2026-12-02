import assert from "node:assert/strict";
import test from "node:test";
import { readWithFallback } from "./reading.js";

test("offline reading uses the built-in all-ages fallback and flags After Dark offline", async () => {
  const result = await readWithFallback(async () => { throw new Error("offline"); }, null, true);
  assert.equal(result.online, false);
  assert.equal(result.showOfflineNote, true);
  assert.equal(result.reading.fortune.mature, false);
});

test("online reading stays online without showing the offline note", async () => {
  const expected = { fortune: { mature: true } };
  const result = await readWithFallback(async () => expected, null, true);
  assert.equal(result.reading, expected);
  assert.equal(result.online, true);
  assert.equal(result.showOfflineNote, false);
});
