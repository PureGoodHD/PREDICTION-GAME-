import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const directory = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");

export async function runMigrations(pool) {
  await pool.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  await pool.query("ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY");
  const files = (await readdir(directory)).filter(name => /^\d{3}_.+\.sql$/.test(name)).sort();
  const applied = new Set((await pool.query("SELECT name FROM schema_migrations")).rows.map(row => row.name));
  for (const name of files) {
    if (applied.has(name)) continue;
    const sql = await readFile(join(directory, name), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
      await client.query("COMMIT");
      process.stdout.write(`Applied ${name}\n`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}

export async function rollbackMigration(pool, name) {
  if (!/^\d{3}_[a-z0-9_]+$/.test(name ?? "")) throw new Error("Specify a numbered migration without the .sql suffix");
  const migrationName = `${name}.sql`;
  const down = await readFile(join(directory, `${name}.down.sql`), "utf8");
  const latest = await pool.query("SELECT name FROM schema_migrations ORDER BY name DESC LIMIT 1");
  if (latest.rows[0]?.name !== migrationName) throw new Error("Only the latest applied migration can be rolled back");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(down);
    await client.query("DELETE FROM schema_migrations WHERE name = $1", [migrationName]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
