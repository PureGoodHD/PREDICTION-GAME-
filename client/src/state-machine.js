export const GAME_STATES = Object.freeze(["idle", "detecting", "holding", "reading", "revealed", "rated"]);

const transitions = Object.freeze({
  idle: { START_SCAN: "detecting", NO_CAMERA: "reading" },
  detecting: { HAND_STABLE: "holding", CANCEL: "idle" },
  holding: { HAND_MOVED: "detecting", HOLD_COMPLETE: "reading", CANCEL: "idle" },
  reading: { READING_COMPLETE: "revealed", CANCEL: "idle" },
  revealed: { RATE: "rated", CANCEL: "idle" },
  rated: { REROLL: "reading", CONTINUE: "idle" }
});

export function createGameMachine() {
  let current = "idle";
  return {
    get state() {
      return current;
    },
    send(event) {
      const next = transitions[current][event];
      if (!next) throw new Error(`Invalid game transition: ${current} -> ${event}`);
      current = next;
      return current;
    },
    reset() {
      current = "idle";
      return current;
    }
  };
}
