import crypto from "node:crypto";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  sessionSecret,
} from "@/lib/shopify/constants";

export type Session = { userId: string; email: string; name?: string };

function sign(encoded: string): string {
  return crypto.createHmac("sha256", sessionSecret()).update(encoded).digest("hex");
}

export function serializeSession(session: Session): string {
  const encoded = Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function parseSession(raw: string): Session | null {
  const idx = raw.lastIndexOf(".");
  if (idx <= 0) return null;
  const encoded = raw.slice(0, idx);
  const sig = raw.slice(idx + 1);
  const expected = sign(encoded);
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Session;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  return raw ? parseSession(raw) : null;
}

export async function setSession(session: Session): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, serializeSession(session), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
