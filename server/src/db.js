import pg from "pg";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : undefined,
  max: Number(process.env.PG_POOL_SIZE ?? 5),
  idleTimeoutMillis: 30000
});

export async function query(text, values) {
  return pool.query(text, values);
}
