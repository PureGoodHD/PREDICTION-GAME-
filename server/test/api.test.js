import assert from "node:assert/strict";
import test from "node:test";
import request from "supertest";
import { createApp } from "../src/app.js";

const playerId = "4f452e2a-3183-4b1e-9f50-92c32c1aa040";
const features = { size: 0.35, spread: 0.7, thumb: 0.4, curled: 0.4, fingers: { thumb: 0.4, index: 0.5, middle: 0.5, ring: 0.5, pinky: 0.5 } };
const achievementRows = [
  { id: "first_reading", name: "Palm Pilot", description: "Receive your first reading.", earned_at: null }
];

class MemoryDb {
  constructor() {
    this.players = new Map();
    this.readings = [];
    this.daily = new Map();
    this.feedback = [];
    this.playerAchievements = new Set();
    this.nextReadingId = 1;
    const lines = { thumb: "Thumb line.", index: "Index line.", middle: "Middle line.", ring: "Ring line.", pinky: "Pinky line." };
    this.fortunes = ["wide", "thumb", "fist", "small", "balanced"].flatMap((category, index) => [
      { id: index + 1, category, tags: [category], pack: "default", weight: 1, opening: `All ages ${category}.`, fingerLines: lines, closing: "The ordinary ending.", mature: false },
      { id: index + 101, category, tags: [category], pack: "after_dark", weight: 1, opening: `Adult ${category}.`, fingerLines: lines, closing: "The later ending.", mature: true }
    ]);
  }

  async query(sql, values = []) {
    const normalized = sql.replace(/\s+/g, " ").trim();
    if (normalized === "SELECT 1") return { rows: [{ "?column?": 1 }] };
    if (normalized.startsWith("INSERT INTO players")) {
      if (!this.players.has(values[0])) this.players.set(values[0], { id: values[0], mature_confirmed: false, mature_enabled: false, mature_confirmed_at: null, daily_streak: 0, last_daily_date: null });
      return { rows: [] };
    }
    if (normalized.startsWith("SELECT mature_confirmed, mature_enabled, daily_streak, last_daily_date::text AS last_daily_date FROM players")) {
      const player = this.players.get(values[0]);
      return { rows: player ? [{ ...player }] : [] };
    }
    if (normalized.startsWith("UPDATE players SET mature_confirmed = true")) {
      const player = this.players.get(values[0]);
      if (!player) return { rows: [] };
      player.mature_confirmed = true;
      player.mature_confirmed_at = new Date().toISOString();
      player.mature_enabled = true;
      return { rows: [{ mature_confirmed: true, mature_enabled: true }] };
    }
    if (normalized.startsWith("UPDATE players SET mature_enabled = false")) {
      const player = this.players.get(values[0]);
      if (!player) return { rows: [] };
      player.mature_enabled = false;
      return { rows: [{ mature_confirmed: player.mature_confirmed, mature_enabled: false }] };
    }
    if (normalized.startsWith("SELECT f.id,") && normalized.includes("FROM fortunes f")) {
      const categoryQuery = normalized.includes("AND f.category = $1");
      const category = categoryQuery ? values[0] : null;
      const allowed = categoryQuery ? values[1] : values[0];
      const player = categoryQuery && values.length === 3 ? values[2] : null;
      const used = new Set(player ? this.readings.filter(reading => reading.player_id === player).map(reading => reading.fortune_id) : []);
      const rows = this.fortunes.filter(fortune => (!category || fortune.category === category) && (allowed || !fortune.mature) && (!normalized.includes("NOT EXISTS") || !used.has(fortune.id)));
      return { rows: rows.slice(0, 500).map(row => ({ ...row })) };
    }
    if (normalized.startsWith("INSERT INTO readings")) {
      const reading = { id: this.nextReadingId++, player_id: values[0], fortune_id: Number(values[1]), features: JSON.parse(values[2]), source: values[3], rating: null };
      this.readings.push(reading);
      return { rows: [{ id: reading.id }] };
    }
    if (normalized.startsWith("INSERT INTO fortune_stats")) return { rows: [] };
    if (normalized.startsWith("SELECT count(*)::int AS count FROM readings WHERE player_id")) {
      return { rows: [{ count: this.readings.filter(row => row.player_id === values[0]).length }] };
    }
    if (normalized.startsWith("SELECT rating, count(*)::int AS count FROM readings")) {
      const grouped = new Map();
      for (const reading of this.readings.filter(row => row.player_id === values[0] && row.rating)) grouped.set(reading.rating, (grouped.get(reading.rating) ?? 0) + 1);
      return { rows: [...grouped].map(([rating, count]) => ({ rating, count })) };
    }
    if (normalized.startsWith("SELECT daily_streak FROM players")) {
      const player = this.players.get(values[0]);
      return { rows: player ? [{ daily_streak: player.daily_streak }] : [] };
    }
    if (normalized.startsWith("SELECT DISTINCT f.category FROM readings")) {
      const categories = new Set(this.readings.filter(row => row.player_id === values[0]).map(row => this.fortunes.find(fortune => fortune.id === row.fortune_id)?.category).filter(Boolean));
      return { rows: [...categories].map(category => ({ category })) };
    }
    if (normalized.startsWith("INSERT INTO player_achievements")) {
      this.playerAchievements.add(`${values[0]}:${values[1]}`);
      return { rows: [] };
    }
    if (normalized.startsWith("UPDATE readings SET rating")) {
      const reading = this.readings.find(row => row.id === values[1] && row.player_id === values[2]);
      if (!reading) return { rows: [] };
      reading.rating = values[0];
      return { rows: [{ fortune_id: reading.fortune_id }] };
    }
    if (normalized.startsWith("UPDATE fortune_stats SET")) return { rows: [] };
    if (normalized.startsWith("SELECT DISTINCT f.id,") && normalized.includes("JOIN readings r")) {
      const [id, allowed] = values;
      const seen = new Set();
      const rows = [];
      for (const reading of this.readings.filter(row => row.player_id === id)) {
        const fortune = this.fortunes.find(item => item.id === reading.fortune_id);
        if (!fortune || (fortune.mature && !allowed) || seen.has(fortune.id)) continue;
        seen.add(fortune.id);
        rows.push({ id: fortune.id, category: fortune.category, opening: fortune.opening, fingerLines: fortune.fingerLines, closing: fortune.closing, mature: fortune.mature });
      }
      return { rows };
    }
    if (normalized.startsWith("SELECT count(*)::int AS readings")) {
      const own = this.readings.filter(row => row.player_id === values[0]);
      return { rows: [{ readings: own.length, collected: new Set(own.map(row => row.fortune_id)).size }] };
    }
    if (normalized.startsWith("SELECT a.id, a.name, a.description")) return { rows: achievementRows.map(row => ({ ...row })) };
    if (normalized.startsWith("SELECT dr.reading_id AS")) {
      const readingId = this.daily.get(`${values[0]}:${values[1]}`);
      if (!readingId) return { rows: [] };
      const reading = this.readings.find(row => row.id === readingId);
      const fortune = this.fortunes.find(row => row.id === reading.fortune_id);
      const player = this.players.get(values[0]);
      return { rows: [{ readingId, fortuneId: fortune.id, category: fortune.category, opening: fortune.opening, fingerLines: fortune.fingerLines, closing: fortune.closing, mature: fortune.mature, streak: player.daily_streak }] };
    }
    if (normalized.startsWith("INSERT INTO daily_readings")) {
      const key = `${values[0]}:${values[1]}`;
      if (this.daily.has(key)) return { rows: [] };
      this.daily.set(key, Number(values[2]));
      return { rows: [{ reading_id: values[2] }] };
    }
    if (normalized.startsWith("UPDATE daily_readings SET reading_id")) {
      this.daily.set(`${values[1]}:${values[2]}`, Number(values[0]));
      return { rows: [] };
    }
    if (normalized.startsWith("UPDATE players SET daily_streak")) {
      const player = this.players.get(values[2]);
      player.daily_streak = values[0];
      player.last_daily_date = values[1];
      return { rows: [{ daily_streak: player.daily_streak }] };
    }
    if (normalized.startsWith("INSERT INTO feedback")) {
      this.feedback.push({ player_id: values[0], kind: values[1], message: values[2] });
      return { rows: [] };
    }
    if (normalized.startsWith("DELETE FROM players")) {
      this.players.delete(values[0]);
      this.readings = this.readings.filter(row => row.player_id !== values[0]);
      this.feedback = this.feedback.filter(row => row.player_id !== values[0]);
      return { rows: [] };
    }
    if (normalized.startsWith("SELECT count(*)::int AS count FROM players")) return { rows: [{ count: this.players.size }] };
    if (normalized.startsWith("SELECT count(*)::int AS count FROM fortunes")) return { rows: [{ count: this.fortunes.length }] };
    if (normalized.startsWith("SELECT count(*)::int AS count FROM readings")) return { rows: [{ count: this.readings.length }] };
    if (normalized.startsWith("SELECT mature, count(*)::int AS count FROM fortunes")) {
      return { rows: [false, true].map(mature => ({ mature, count: this.fortunes.filter(row => row.mature === mature).length })) };
    }
    throw new Error(`Unhandled test query: ${normalized}`);
  }
}

function quiet(operation) {
  return Promise.resolve().then(operation);
}

function headers(testRequest, id = playerId) {
  return testRequest.set("x-player-id", id);
}

test("the server ignores a client mature flag until the stored confirmation and toggle are on", async () => {
  const db = new MemoryDb();
  const app = createApp({ db, env: { FRONTEND_ORIGIN: "http://localhost:5173" }, logger: () => {} });
  await quiet(() => request(app).post("/api/players").send({ id: playerId }).expect(200));
  const originalRandom = Math.random;
  Math.random = () => 0.999;
  try {
    const unconfirmed = await quiet(() => headers(request(app).post("/api/readings")).send({ features, mature: true }).expect(201));
    assert.equal(unconfirmed.body.fortune.mature, false);
    assert.match(unconfirmed.body.fortune.opening, /^All ages/);
    await quiet(() => headers(request(app).post("/api/players/me/mature")).send({ confirmed: true }).expect(200));
    const enabled = await quiet(() => headers(request(app).post("/api/readings")).send({ features, mature: false }).expect(201));
    assert.equal(enabled.body.fortune.mature, true);
    await quiet(() => headers(request(app).post("/api/players/me/mature")).send({ enabled: false }).expect(200));
    const disabled = await quiet(() => headers(request(app).post("/api/readings")).send({ features, mature: true }).expect(201));
    assert.equal(disabled.body.fortune.mature, false);
  } finally {
    Math.random = originalRandom;
  }
});

test("codex and daily reading stay all-ages while the server toggle is off", async () => {
  const db = new MemoryDb();
  const app = createApp({ db, logger: () => {} });
  await quiet(() => request(app).post("/api/players").send({ id: playerId }).expect(200));
  const originalRandom = Math.random;
  Math.random = () => 0.999;
  try {
    await quiet(() => headers(request(app).post("/api/players/me/mature")).send({ confirmed: true }).expect(200));
    await quiet(() => headers(request(app).post("/api/players/me/mature")).send({ enabled: false }).expect(200));
    const daily = await quiet(() => headers(request(app).post("/api/daily")).send({ mature: true }).expect(201));
    assert.equal(daily.body.fortune.mature, false);
    const codex = await quiet(() => headers(request(app).get("/api/codex")).expect(200));
    assert.ok(codex.body.fortunes.every(fortune => !fortune.mature));
  } finally {
    Math.random = originalRandom;
  }
});

test("every API route has a working integration path and delete removes player-linked data", async () => {
  const db = new MemoryDb();
  const app = createApp({ db, env: { ADMIN_TOKEN: "test-token" }, logger: () => {} });
  const health = await quiet(() => request(app).get("/api/health").expect(200));
  assert.equal(health.body.ok, true);
  await quiet(() => request(app).post("/api/players").send({ id: playerId }).expect(200));
  await quiet(() => headers(request(app).get("/api/players/me/settings")).expect(200));
  await quiet(() => headers(request(app).post("/api/readings")).send({ features }).expect(201));
  await quiet(() => headers(request(app).post("/api/readings/1/rate")).send({ action: "accept" }).expect(200));
  const codex = await quiet(() => headers(request(app).get("/api/codex")).expect(200));
  assert.equal(codex.body.fortunes.length, 1);
  await quiet(() => headers(request(app).get("/api/players/me/progress")).expect(200));
  await quiet(() => headers(request(app).post("/api/daily")).send({}).expect(201));
  await quiet(() => headers(request(app).post("/api/feedback")).send({ kind: "bug", message: "The button wandered off." }).expect(201));
  await quiet(() => request(app).get("/api/admin/stats").expect(401));
  const stats = await quiet(() => request(app).get("/api/admin/stats").set("authorization", "Bearer test-token").expect(200));
  assert.deepEqual(stats.body.fortunesByMature.map(row => row.mature), [false, true]);
  await quiet(() => headers(request(app).delete("/api/players/me")).expect(200));
  assert.equal(db.players.has(playerId), false);
  assert.equal(db.readings.length, 0);
  assert.equal(db.feedback.length, 0);
});

test("API validation rejects malformed features and mature settings", async () => {
  const db = new MemoryDb();
  const app = createApp({ db, logger: () => {} });
  await quiet(() => request(app).post("/api/players").send({ id: playerId }).expect(200));
  await quiet(() => headers(request(app).post("/api/readings")).send({ features: { size: 4 } }).expect(400));
  await quiet(() => headers(request(app).post("/api/players/me/mature")).send({ confirmed: "yes" }).expect(400));
  await quiet(() => headers(request(app).post("/api/feedback")).send({ kind: "other", message: "" }).expect(400));
});

test("IP and player rate limits reject excess requests", async () => {
  const db = new MemoryDb();
  const app = createApp({ db, logger: () => {} });
  await quiet(() => request(app).post("/api/players").send({ id: playerId }).expect(200));
  let response;
  await quiet(async () => {
    for (let index = 0; index < 41; index += 1) response = await headers(request(app).get("/api/players/me/settings"));
  });
  assert.equal(response.status, 429);
});
