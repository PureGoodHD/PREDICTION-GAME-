import assert from "node:assert/strict";
import test from "node:test";
import { fallbackFortuneCount, pickFallback } from "./fallback.js";

test("offline fallback always returns all-ages composed fortunes", () => {
  assert.ok(fallbackFortuneCount >= 10);
  for (let index = 0; index < 80; index += 1) {
    const fortune = pickFallback().fortune;
    assert.equal(fortune.mature, false);
    assert.ok(fortune.opening && fortune.closing && Object.keys(fortune.fingerLines).length === 5);
    assert.doesNotMatch(JSON.stringify(fortune), /18\+|after.dark/i);
  }
});
