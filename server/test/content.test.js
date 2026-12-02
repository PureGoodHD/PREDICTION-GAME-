import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const categories = ["wide", "thumb", "fist", "small", "balanced"];

async function compositions(path) {
  const sql = await readFile(new URL(path, import.meta.url), "utf8");
  const matches = [...sql.matchAll(/\(\s*'(wide|thumb|fist|small|balanced)',\s*ARRAY\[([\s\S]*?)\],\s*jsonb_build_object\(([\s\S]*?)\),\s*ARRAY\[([\s\S]*?)\]\s*\)/g)];
  return { sql, blocks: matches.map(match => ({ category: match[1], openings: (match[2].match(/^\s*'[^']*'\s*,?$/gm) ?? []).length, closings: (match[4].match(/^\s*'[^']*'\s*,?$/gm) ?? []).length })) };
}

test("default migration creates 200 all-ages composed fortunes across five categories", async () => {
  const result = await compositions("../migrations/002_default_content.sql");
  assert.deepEqual(result.blocks.map(block => block.category), categories);
  assert.equal(result.blocks.reduce((sum, block) => sum + block.openings * block.closings, 0), 200);
  assert.match(result.sql, /SELECT c\.category,[\s\S]*?false\s*\nFROM content/);
});

test("After Dark migration creates 100 mature compositions and rolls back independently", async () => {
  const result = await compositions("../migrations/003_after_dark_pack.sql");
  assert.deepEqual(result.blocks.map(block => block.category), categories);
  assert.equal(result.blocks.reduce((sum, block) => sum + block.openings * block.closings, 0), 100);
  assert.match(result.sql, /'after_dark'[\s\S]*?true\s*\nFROM content/);
  const down = await readFile(new URL("../migrations/003_after_dark_pack.down.sql", import.meta.url), "utf8");
  assert.match(down, /DELETE FROM fortunes WHERE mature = true/);
  assert.doesNotMatch(down, /mature\s*=\s*false|pack\s*=\s*'default'/);
});

test("schema stores no birthdate and indexes the mature flag", async () => {
  const schema = await readFile(new URL("../migrations/001_initial.sql", import.meta.url), "utf8");
  assert.match(schema, /mature_confirmed boolean NOT NULL DEFAULT false/);
  assert.match(schema, /mature_confirmed_at timestamptz/);
  assert.match(schema, /mature_enabled boolean NOT NULL DEFAULT false/);
  assert.match(schema, /mature boolean NOT NULL DEFAULT false/);
  assert.match(schema, /fortunes_mature_idx ON fortunes \(mature\)/);
  assert.doesNotMatch(schema, /birthdate|date_of_birth|date of birth/i);
  assert.match(schema, /ALTER TABLE players ENABLE ROW LEVEL SECURITY/);
  assert.match(schema, /ALTER TABLE fortunes ENABLE ROW LEVEL SECURITY/);
});
