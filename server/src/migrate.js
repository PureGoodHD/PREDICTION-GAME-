import pg from "pg";
import { rollbackMigration, runMigrations } from "./migration-runner.js";

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

try {
  if (process.argv[2] === "rollback") {
    await rollbackMigration(pool, process.argv[3]);
    process.stdout.write(`Rolled back ${process.argv[3]}.sql\n`);
  } else {
    await runMigrations(pool);
  }
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
