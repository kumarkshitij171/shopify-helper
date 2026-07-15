import { encrypt, decrypt } from "@/lib/vault";
import { ensureSchema, getPool } from "@/lib/db";

export async function upsertConnector(
  userId: string,
  type: string,
  shop: string | null,
  data: unknown,
): Promise<void> {
  await ensureSchema();
  // Encrypt the payload at rest; the JSONB column stores the ENC(...) blob.
  const encrypted = encrypt(JSON.stringify(data));
  await getPool().query(
    `INSERT INTO connector (user_id, type, shop, data, created_at, updated_at)
     VALUES ($1, $2, $3, $4, now(), now())
     ON CONFLICT (user_id, type) DO UPDATE SET
       shop = EXCLUDED.shop,
       data = EXCLUDED.data,
       updated_at = now()`,
    [userId, type, shop, JSON.stringify(encrypted)],
  );
}

export async function readConnector<T>(
  userId: string,
  type: string,
): Promise<T | undefined> {
  await ensureSchema();
  const { rows } = await getPool().query<{ data: unknown }>(
    "SELECT data FROM connector WHERE user_id = $1 AND type = $2 LIMIT 1",
    [userId, type],
  );
  const stored = rows[0]?.data;
  if (stored == null) return undefined;
  // Encrypted rows come back as an ENC(...) string; legacy plaintext rows come
  // back as the object itself.
  if (typeof stored === "string") {
    return JSON.parse(decrypt(stored) as string) as T;
  }
  return stored as T;
}

export async function deleteConnector(userId: string, type: string): Promise<void> {
  await ensureSchema();
  await getPool().query(
    "DELETE FROM connector WHERE user_id = $1 AND type = $2",
    [userId, type],
  );
}
