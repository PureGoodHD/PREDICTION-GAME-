import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { performance } from "node:perf_hooks";
import { pool } from "./db.js";
import { allowedBySettings, categoryForDate, categoryForFeatures, pickFortune } from "./fortune-service.js";
import { feedbackBodySchema, matureBodySchema, playerBodySchema, playerIdSchema, ratingBodySchema, readingBodySchema } from "./validation.js";

function json(response, status, value) {
  return response.status(status).json(value);
}

function parsed(schema, value, response) {
  const result = schema.safeParse(value);
  if (!result.success) {
    json(response, 400, { error: "Invalid request" });
    return null;
  }
  return result.data;
}

function playerIdFrom(request, response) {
  const result = playerIdSchema.safeParse(request.get("x-player-id"));
  if (!result.success) {
    json(response, 400, { error: "A valid player id is required" });
    return null;
  }
  return result.data;
}

async function settingsFor(db, playerId) {
  const result = await db.query("SELECT mature_confirmed, mature_enabled, daily_streak, last_daily_date::text AS last_daily_date FROM players WHERE id = $1", [playerId]);
  return result.rows[0] ?? null;
}

function fortuneResponse(fortune, readingId, extra = {}) {
  return {
    readingId: Number(readingId),
    fortune: {
      id: Number(fortune.id),
      category: fortune.category,
      opening: fortune.opening,
      fingerLines: fortune.fingerLines,
      closing: fortune.closing,
      mature: Boolean(fortune.mature)
    },
    ...extra
  };
}

async function addReading(db, playerId, fortune, features, source) {
  const result = await db.query(
    "INSERT INTO readings (player_id, fortune_id, features, source) VALUES ($1, $2, $3, $4) RETURNING id",
    [playerId, fortune.id, JSON.stringify(features), source]
  );
  await db.query("INSERT INTO fortune_stats (fortune_id) VALUES ($1) ON CONFLICT (fortune_id) DO NOTHING", [fortune.id]);
  return result.rows[0].id;
}

async function grantAchievements(db, playerId) {
  const [readings, ratings, streak, categories] = await Promise.all([
    db.query("SELECT count(*)::int AS count FROM readings WHERE player_id = $1", [playerId]),
    db.query("SELECT rating, count(*)::int AS count FROM readings WHERE player_id = $1 AND rating IS NOT NULL GROUP BY rating", [playerId]),
    db.query("SELECT daily_streak FROM players WHERE id = $1", [playerId]),
    db.query("SELECT DISTINCT f.category FROM readings r JOIN fortunes f ON f.id = r.fortune_id WHERE r.player_id = $1", [playerId])
  ]);
  const counts = Object.fromEntries(ratings.rows.map(row => [row.rating, Number(row.count)]));
  const earned = new Set();
  if (Number(readings.rows[0]?.count) >= 1) earned.add("first_reading");
  if ((counts.argue ?? 0) >= 5) earned.add("argue_five");
  if ((counts.accept ?? 0) >= 5) earned.add("accept_five");
  if ((counts.reroll ?? 0) >= 5) earned.add("reroll_five");
  if (Number(streak.rows[0]?.daily_streak) >= 7) earned.add("streak_seven");
  for (const row of categories.rows) earned.add(`collect_${row.category}`);
  for (const id of earned) {
    await db.query("INSERT INTO player_achievements (player_id, achievement_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [playerId, id]);
  }
}

export function createApp({ db = pool, env = process.env, logger = line => process.stdout.write(line) } = {}) {
  const app = express();
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      const allowed = env.FRONTEND_ORIGIN ?? "http://localhost:5173";
      if (!origin || origin === allowed) callback(null, true);
      else callback(new Error("Origin not allowed"));
    }
  }));
  app.use(express.json({ limit: "16kb" }));
  app.use(rateLimit({ windowMs: 60000, limit: 120, standardHeaders: true, legacyHeaders: false }));
  app.use(rateLimit({
    windowMs: 60000,
    limit: 40,
    keyGenerator: request => request.get("x-player-id") ?? "anonymous",
    standardHeaders: true,
    legacyHeaders: false
  }));
  app.use((request, response, next) => {
    const started = performance.now();
    response.on("finish", () => {
      const record = { method: request.method, path: request.path, status: response.statusCode, durationMs: Math.round(performance.now() - started) };
      logger(`${JSON.stringify(record)}\n`);
    });
    next();
  });

  app.get("/api/health", async (_request, response, next) => {
    try {
      await db.query("SELECT 1");
      json(response, 200, { ok: true });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/players", async (request, response, next) => {
    const body = parsed(playerBodySchema, request.body, response);
    if (!body) return;
    try {
      await db.query("INSERT INTO players (id) VALUES ($1) ON CONFLICT (id) DO NOTHING", [body.id]);
      json(response, 200, { id: body.id });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/players/me/settings", async (request, response, next) => {
    const playerId = playerIdFrom(request, response);
    if (!playerId) return;
    try {
      const settings = await settingsFor(db, playerId);
      if (!settings) return json(response, 404, { error: "Player not found" });
      json(response, 200, { matureConfirmed: settings.mature_confirmed, matureEnabled: settings.mature_enabled });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/players/me/mature", async (request, response, next) => {
    const playerId = playerIdFrom(request, response);
    if (!playerId) return;
    const body = parsed(matureBodySchema, request.body, response);
    if (!body) return;
    try {
      const result = "confirmed" in body && body.confirmed
        ? await db.query("UPDATE players SET mature_confirmed = true, mature_confirmed_at = now(), mature_enabled = true WHERE id = $1 RETURNING mature_confirmed, mature_enabled", [playerId])
        : await db.query("UPDATE players SET mature_enabled = false WHERE id = $1 RETURNING mature_confirmed, mature_enabled", [playerId]);
      if (!result.rows[0]) return json(response, 404, { error: "Player not found" });
      json(response, 200, { matureConfirmed: result.rows[0].mature_confirmed, matureEnabled: result.rows[0].mature_enabled });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/readings", async (request, response, next) => {
    const playerId = playerIdFrom(request, response);
    if (!playerId) return;
    const body = parsed(readingBodySchema, request.body, response);
    if (!body) return;
    try {
      const settings = await settingsFor(db, playerId);
      if (!settings) return json(response, 404, { error: "Player not found" });
      const matureAllowed = allowedBySettings(settings);
      const category = categoryForFeatures(body.features);
      const fortune = await pickFortune(db, { playerId, category, matureAllowed });
      if (!fortune) return json(response, 503, { error: "No fortunes are available" });
      const readingId = await addReading(db, playerId, fortune, body.features, "scan");
      await grantAchievements(db, playerId);
      json(response, 201, fortuneResponse(fortune, readingId));
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/readings/:id/rate", async (request, response, next) => {
    const playerId = playerIdFrom(request, response);
    if (!playerId) return;
    const body = parsed(ratingBodySchema, request.body, response);
    if (!body) return;
    const readingId = Number(request.params.id);
    if (!Number.isSafeInteger(readingId) || readingId < 1) return json(response, 400, { error: "Invalid reading id" });
    try {
      const updated = await db.query("UPDATE readings SET rating = $1 WHERE id = $2 AND player_id = $3 RETURNING fortune_id", [body.action, readingId, playerId]);
      if (!updated.rows[0]) return json(response, 404, { error: "Reading not found" });
      const column = `${body.action}_count`;
      await db.query(`UPDATE fortune_stats SET ${column} = ${column} + 1 WHERE fortune_id = $1`, [updated.rows[0].fortune_id]);
      await grantAchievements(db, playerId);
      json(response, 200, { ok: true });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/codex", async (request, response, next) => {
    const playerId = playerIdFrom(request, response);
    if (!playerId) return;
    try {
      const settings = await settingsFor(db, playerId);
      if (!settings) return json(response, 404, { error: "Player not found" });
      const matureAllowed = allowedBySettings(settings);
      const result = await db.query(
        `SELECT DISTINCT f.id, f.category, f.opening, f.finger_lines AS "fingerLines", f.closing, f.mature
         FROM fortunes f JOIN readings r ON r.fortune_id = f.id
         WHERE r.player_id = $1 AND (f.mature = false OR $2 = true)
         ORDER BY f.category, f.id`,
        [playerId, matureAllowed]
      );
      json(response, 200, { fortunes: result.rows.map(fortune => ({ ...fortune, id: Number(fortune.id), mature: Boolean(fortune.mature) })) });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/players/me/progress", async (request, response, next) => {
    const playerId = playerIdFrom(request, response);
    if (!playerId) return;
    try {
      const settings = await settingsFor(db, playerId);
      if (!settings) return json(response, 404, { error: "Player not found" });
      const [totals, achievements] = await Promise.all([
        db.query("SELECT count(*)::int AS readings, count(DISTINCT fortune_id)::int AS collected FROM readings WHERE player_id = $1", [playerId]),
        db.query("SELECT a.id, a.name, a.description, pa.earned_at FROM achievements a LEFT JOIN player_achievements pa ON pa.achievement_id = a.id AND pa.player_id = $1 ORDER BY a.id", [playerId])
      ]);
      json(response, 200, { readings: totals.rows[0].readings, collected: totals.rows[0].collected, achievements: achievements.rows });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/daily", async (request, response, next) => {
    const playerId = playerIdFrom(request, response);
    if (!playerId) return;
    try {
      const settings = await settingsFor(db, playerId);
      if (!settings) return json(response, 404, { error: "Player not found" });
      const matureAllowed = allowedBySettings(settings);
      const day = new Date().toISOString().slice(0, 10);
      const existing = await db.query(
        `SELECT dr.reading_id AS "readingId", r.fortune_id AS "fortuneId", f.category, f.opening, f.finger_lines AS "fingerLines", f.closing, f.mature, p.daily_streak AS streak
         FROM daily_readings dr JOIN readings r ON r.id = dr.reading_id JOIN fortunes f ON f.id = r.fortune_id JOIN players p ON p.id = dr.player_id
         WHERE dr.player_id = $1 AND dr.reading_date = $2`,
        [playerId, day]
      );
      if (existing.rows[0] && (!existing.rows[0].mature || matureAllowed)) {
        const row = existing.rows[0];
        return json(response, 200, fortuneResponse({ id: row.fortuneId, category: row.category, opening: row.opening, fingerLines: row.fingerLines, closing: row.closing, mature: row.mature }, row.readingId, { streak: row.streak, date: day }));
      }
      const category = existing.rows[0]?.category ?? categoryForDate(day);
      const fortune = await pickFortune(db, { playerId, category, matureAllowed });
      if (!fortune) return json(response, 503, { error: "No fortunes are available" });
      const readingId = await addReading(db, playerId, fortune, {}, "daily");
      if (existing.rows[0]) {
        await db.query("UPDATE daily_readings SET reading_id = $1 WHERE player_id = $2 AND reading_date = $3", [readingId, playerId, day]);
        const player = await db.query("SELECT daily_streak FROM players WHERE id = $1", [playerId]);
        return json(response, 200, fortuneResponse(fortune, readingId, { streak: player.rows[0].daily_streak, date: day }));
      }
      const inserted = await db.query("INSERT INTO daily_readings (player_id, reading_date, reading_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING reading_id", [playerId, day, readingId]);
      if (!inserted.rows[0]) return json(response, 409, { error: "Daily reading already claimed" });
      const previous = settings.last_daily_date ? new Date(`${settings.last_daily_date}T00:00:00Z`) : null;
      const yesterday = new Date(`${day}T00:00:00Z`);
      yesterday.setUTCDate(yesterday.getUTCDate() - 1);
      const nextStreak = previous?.toISOString().slice(0, 10) === yesterday.toISOString().slice(0, 10) ? settings.daily_streak + 1 : 1;
      const player = await db.query("UPDATE players SET daily_streak = $1, last_daily_date = $2 WHERE id = $3 RETURNING daily_streak", [nextStreak, day, playerId]);
      await db.query("INSERT INTO player_achievements (player_id, achievement_id) VALUES ($1, 'first_daily') ON CONFLICT DO NOTHING", [playerId]);
      if (nextStreak >= 7) await db.query("INSERT INTO player_achievements (player_id, achievement_id) VALUES ($1, 'streak_seven') ON CONFLICT DO NOTHING", [playerId]);
      json(response, 201, fortuneResponse(fortune, readingId, { streak: player.rows[0].daily_streak, date: day }));
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/feedback", async (request, response, next) => {
    const playerId = playerIdFrom(request, response);
    if (!playerId) return;
    const body = parsed(feedbackBodySchema, request.body, response);
    if (!body) return;
    try {
      await db.query("INSERT INTO feedback (player_id, kind, message) VALUES ($1, $2, $3)", [playerId, body.kind, body.message]);
      json(response, 201, { ok: true });
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/players/me", async (request, response, next) => {
    const playerId = playerIdFrom(request, response);
    if (!playerId) return;
    try {
      await db.query("DELETE FROM players WHERE id = $1", [playerId]);
      json(response, 200, { deleted: true });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/admin/stats", async (request, response, next) => {
    if (!env.ADMIN_TOKEN || request.get("authorization") !== `Bearer ${env.ADMIN_TOKEN}`) return json(response, 401, { error: "Unauthorized" });
    try {
      const [players, fortunes, readings, mature] = await Promise.all([
        db.query("SELECT count(*)::int AS count FROM players"),
        db.query("SELECT count(*)::int AS count FROM fortunes WHERE active = true"),
        db.query("SELECT count(*)::int AS count FROM readings"),
        db.query("SELECT mature, count(*)::int AS count FROM fortunes GROUP BY mature ORDER BY mature")
      ]);
      json(response, 200, { players: players.rows[0].count, activeFortunes: fortunes.rows[0].count, readings: readings.rows[0].count, fortunesByMature: mature.rows });
    } catch (error) {
      next(error);
    }
  });

  app.use((error, _request, response, _next) => {
    if (response.headersSent) return;
    if (error.type === "entity.too.large") return json(response, 413, { error: "Request body is too large" });
    if (error.message === "Origin not allowed") return json(response, 403, { error: "Origin not allowed" });
    process.stderr.write(`${JSON.stringify({ event: "request_error", message: error.message })}\n`);
    json(response, 500, { error: "Something went wrong" });
  });

  return app;
}
