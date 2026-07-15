import crypto from "node:crypto";

const ENC_PREFIX = "ENC(";
const ENC_SUFFIX = ")";
const IV_BYTES = 12;
const TAG_BYTES = 16;

const KEY_ENV = "SCAI_VAULT_KEY";

function key(): Buffer {
  const keyString = process.env[KEY_ENV];
  if (!keyString) {
    throw new Error(`Missing ${KEY_ENV} in .env.local`);
  }
  return crypto.createHash("sha256").update(keyString, "utf8").digest();
}

export function encrypt(plaintext: string | null): string | null {
  if (plaintext == null) return null;
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv, {
    authTagLength: TAG_BYTES,
  });
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  const combined = Buffer.concat([iv, ciphertext, tag]);
  return `${ENC_PREFIX}${combined.toString("base64")}${ENC_SUFFIX}`;
}

export function decrypt(value: string | null): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  if (!(trimmed.startsWith(ENC_PREFIX) && trimmed.endsWith(ENC_SUFFIX))) {
    return value;
  }
  const encoded = trimmed.slice(ENC_PREFIX.length, trimmed.length - ENC_SUFFIX.length);
  const combined = Buffer.from(encoded, "base64");
  const iv = combined.subarray(0, IV_BYTES);
  const tag = combined.subarray(combined.length - TAG_BYTES);
  const ciphertext = combined.subarray(IV_BYTES, combined.length - TAG_BYTES);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key(), iv, {
    authTagLength: TAG_BYTES,
  });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString(
    "utf8",
  );
}

export function encryptJSON(value: unknown): string {
  return encrypt(JSON.stringify(value)) as string;
}

export function decryptJSON<T>(value: string): T {
  return JSON.parse(decrypt(value) as string) as T;
}
