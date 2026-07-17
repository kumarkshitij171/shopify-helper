import { Pool } from "pg";

const globalForDb = globalThis as unknown as {
  __pgPool?: Pool;
  __schemaReady?: Promise<void>;
};

export function getPool(): Pool {
  if (!process.env.DATABASE_URL) {
    throw new Error("Missing DATABASE_URL in .env.local");
  }
  if (!globalForDb.__pgPool) {
    const url = new URL(process.env.DATABASE_URL);
    const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    globalForDb.__pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
  }
  return globalForDb.__pgPool;
}

export function ensureSchema(): Promise<void> {
  if (!globalForDb.__schemaReady) {
    globalForDb.__schemaReady = initSchema();
  }
  return globalForDb.__schemaReady;
}

const CREATE_CONNECTOR = `CREATE TABLE IF NOT EXISTS connector (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  shop TEXT,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, type)
)`;

async function initSchema(): Promise<void> {
  const pool = getPool();
  await pool.query(`CREATE TABLE IF NOT EXISTS users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    google_sub TEXT UNIQUE NOT NULL,
    email TEXT NOT NULL,
    name TEXT,
    tokens JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await pool.query(CREATE_CONNECTOR);
}
