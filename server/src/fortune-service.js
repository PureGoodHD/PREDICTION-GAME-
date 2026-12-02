import { categories, classifyFeatures } from "./category.js";

function chooseWeighted(rows) {
  if (!rows.length) return null;
  const total = rows.reduce((sum, row) => sum + Math.max(1, Number(row.weight)), 0);
  let point = Math.random() * total;
  for (const row of rows) {
    point -= Math.max(1, Number(row.weight));
    if (point <= 0) return row;
  }
  return rows.at(-1);
}

export async function getAllowedFortunes(db, { playerId, category, matureAllowed }) {
  const eligible = await db.query(
    `SELECT f.id, f.category, f.tags, f.pack, f.weight, f.opening, f.finger_lines AS "fingerLines", f.closing, f.mature
     FROM fortunes f
     WHERE f.active = true AND f.category = $1
       AND (f.mature = false OR $2 = true)
       AND NOT EXISTS (
         SELECT 1 FROM readings r
         WHERE r.player_id = $3 AND r.fortune_id = f.id
       )
     ORDER BY f.id
     LIMIT 500`,
    [category, matureAllowed, playerId]
  );
  if (eligible.rows.length) return eligible.rows;
  const repeated = await db.query(
    `SELECT f.id, f.category, f.tags, f.pack, f.weight, f.opening, f.finger_lines AS "fingerLines", f.closing, f.mature
     FROM fortunes f
     WHERE f.active = true AND f.category = $1 AND (f.mature = false OR $2 = true)
     ORDER BY f.id
     LIMIT 500`,
    [category, matureAllowed]
  );
  if (repeated.rows.length) return repeated.rows;
  const fallback = await db.query(
    `SELECT f.id, f.category, f.tags, f.pack, f.weight, f.opening, f.finger_lines AS "fingerLines", f.closing, f.mature
     FROM fortunes f
     WHERE f.active = true AND (f.mature = false OR $1 = true)
     ORDER BY f.id
     LIMIT 500`,
    [matureAllowed]
  );
  return fallback.rows;
}

export async function pickFortune(db, options) {
  const rows = await getAllowedFortunes(db, options);
  return chooseWeighted(rows);
}

export function categoryForFeatures(features) {
  return classifyFeatures(features);
}

export function categoryForDate(date) {
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86400000);
  return categories[((day % categories.length) + categories.length) % categories.length];
}

export function allowedBySettings(settings) {
  return Boolean(settings?.mature_confirmed && settings?.mature_enabled);
}
