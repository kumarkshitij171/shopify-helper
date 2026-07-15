import { encrypt } from "@/lib/vault";
import { ensureSchema, getPool } from "@/lib/db";

export type UserRecord = {
  id: string;
  email: string;
  name?: string;
};

export async function upsertUser(
  googleSub: string,
  email: string,
  name: string | undefined,
  tokens: unknown,
): Promise<string> {
  await ensureSchema();
  const { rows } = await getPool().query<{ id: string }>(
    `INSERT INTO users (google_sub, email, name, tokens)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (google_sub) DO UPDATE SET
       email = EXCLUDED.email,
       name = EXCLUDED.name,
       tokens = EXCLUDED.tokens,
       updated_at = now()
     RETURNING id`,
    [googleSub, email, name ?? null, JSON.stringify(encrypt(JSON.stringify(tokens)))],
  );
  return rows[0].id;
}

export async function getUserById(id: string): Promise<UserRecord | null> {
  await ensureSchema();
  try {
    const { rows } = await getPool().query<{
      id: string;
      email: string;
      name: string | null;
    }>("SELECT id, email, name FROM users WHERE id = $1 LIMIT 1", [id]);
    const row = rows[0];
    if (!row) return null;
    return { id: row.id, email: row.email, name: row.name ?? undefined };
  } catch {
    // A non-uuid id (e.g. a stale pre-migration session) is simply "not found".
    return null;
  }
}
