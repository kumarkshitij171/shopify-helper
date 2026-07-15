import { Pool } from "pg";
import { decrypt, encrypt } from "@/lib/vault";

const globalForDb = globalThis as unknown as {
  __pgPool?: Pool;
  __schemaReady?: Promise<void>;
};

export function getPool(): Pool {
  if (!process.env.DATABASE_URL) {
    throw new Error("Missing DATABASE_URL in .env.local");
  }
  if (!globalForDb.__pgPool) {
    globalForDb.__pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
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
  await migrateLegacyConnector(pool);
  await pool.query(CREATE_CONNECTOR);
}

// One-time migration from the original single-table layout, where the connector
// table held a text user_id (the Google sub) and mixed GOOGLE identity rows in
// with the commerce connectors. Runs only while that legacy shape is present.
async function migrateLegacyConnector(pool: Pool): Promise<void> {
  const col = await pool.query<{ data_type: string }>(
    `SELECT data_type FROM information_schema.columns
     WHERE table_name = 'connector' AND column_name = 'user_id'`,
  );
  const legacy = col.rows[0];
  if (!legacy || legacy.data_type === "uuid") return;

  const { rows } = await pool.query<{
    user_id: string;
    type: string;
    shop: string | null;
    data: unknown;
  }>("SELECT user_id, type, shop, data FROM connector");

  const decode = (stored: unknown): Record<string, unknown> =>
    typeof stored === "string"
      ? (JSON.parse(decrypt(stored) as string) as Record<string, unknown>)
      : (stored as Record<string, unknown>);

  const idByGoogleSub = new Map<string, string>();
  for (const r of rows.filter((r) => r.type === "GOOGLE")) {
    const bundle = decode(r.data);
    const ins = await pool.query<{ id: string }>(
      `INSERT INTO users (google_sub, email, name, tokens)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (google_sub) DO UPDATE SET
         email = EXCLUDED.email, name = EXCLUDED.name,
         tokens = EXCLUDED.tokens, updated_at = now()
       RETURNING id`,
      [
        r.user_id,
        String(bundle.email ?? "unknown"),
        bundle.name != null ? String(bundle.name) : null,
        JSON.stringify(encrypt(JSON.stringify(bundle))),
      ],
    );
    idByGoogleSub.set(r.user_id, ins.rows[0].id);
  }

  await pool.query("ALTER TABLE connector RENAME TO connector_legacy");
  await pool.query(CREATE_CONNECTOR);

  for (const r of rows.filter((r) => r.type !== "GOOGLE")) {
    const uid = idByGoogleSub.get(r.user_id);
    if (!uid) continue;
    await pool.query(
      `INSERT INTO connector (user_id, type, shop, data)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, type) DO NOTHING`,
      [uid, r.type, r.shop, JSON.stringify(r.data)],
    );
  }

  await pool.query("DROP TABLE connector_legacy");
}
