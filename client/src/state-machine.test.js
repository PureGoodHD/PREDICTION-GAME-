import assert from "node:assert/strict";
import test from "node:test";
import { createGameMachine, GAME_STATES } from "./state-machine.js";

test("game follows the scan, hold, reading, reveal, and rating flow", () => {
  const game = createGameMachine();
  assert.equal(game.state, "idle");
  assert.equal(game.send("START_SCAN"), "detecting");
  assert.equal(game.send("HAND_STABLE"), "holding");
  assert.equal(game.send("HAND_MOVED"), "detecting");
  assert.equal(game.send("HAND_STABLE"), "holding");
  assert.equal(game.send("HOLD_COMPLETE"), "reading");
  assert.equal(game.send("READING_COMPLETE"), "revealed");
  assert.equal(game.send("RATE"), "rated");
  assert.equal(game.send("CONTINUE"), "idle");
  assert.deepEqual(GAME_STATES, ["idle", "detecting", "holding", "reading", "revealed", "rated"]);
});

test("reroll returns to reading and invalid transitions are rejected", () => {
  const game = createGameMachine();
  game.send("NO_CAMERA");
  game.send("READING_COMPLETE");
  game.send("RATE");
  assert.equal(game.send("REROLL"), "reading");
  assert.throws(() => game.send("HAND_STABLE"), /Invalid game transition/);
});
