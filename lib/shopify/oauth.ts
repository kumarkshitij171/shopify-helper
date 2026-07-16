import crypto from "node:crypto";
import { shopifyConfig } from "@/lib/shopify/constants";
import type { TokenPayload } from "@/lib/shopify/store";

const SHOP_SUFFIX = ".myshopify.com";

export function normalizeShop(input: string): string {
  let shop = (input || "").trim().toLowerCase();
  shop = shop.replace(/^https?:\/\//, "");
  shop = shop.split("/")[0];
  shop = shop.replace(/\/+$/, "");
  return shop;
}

export function validateShop(shop: string): string {
  const normalized = normalizeShop(shop);
  const ok =
    normalized.endsWith(SHOP_SUFFIX) &&
    /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(normalized);
  if (!ok) {
    throw new Error(`Invalid shop domain: "${shop}". Expected <store>.myshopify.com`);
  }
  return normalized;
}

function base64url(buf: Buffer): string {
  return buf.toString("base64url");
}

function hmacHex(message: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(message).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

type StatePayload = { shop: string; nonce: string; userId: string };

export function createSignedState(
  shop: string,
  nonce: string,
  userId: string,
  secret: string,
): string {
  const payload: StatePayload = { shop, nonce, userId };
  const encoded = base64url(Buffer.from(JSON.stringify(payload), "utf8"));
  const sig = hmacHex(encoded, secret);
  return `${encoded}.${sig}`;
}

export function verifyAndDecodeState(state: string, secret: string): StatePayload {
  const idx = state.lastIndexOf(".");
  if (idx <= 0) throw new Error("Malformed state");
  const encoded = state.slice(0, idx);
  const sig = state.slice(idx + 1);
  if (!safeEqualHex(sig, hmacHex(encoded, secret))) {
    throw new Error("State signature mismatch");
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as StatePayload;
    if (!parsed.shop || !parsed.nonce || !parsed.userId) {
      throw new Error("Incomplete state");
    }
    return parsed;
  } catch {
    throw new Error("Could not decode state");
  }
}

export function buildAuthUrl(shop: string, scopes: string, state: string): string {
  const { clientId, redirectUri } = shopifyConfig();
  const params = new URLSearchParams({
    client_id: clientId,
    scope: scopes,
    redirect_uri: redirectUri,
    state,
  });
  return `https://${shop}/admin/oauth/authorize?${params.toString()}`;
}

export function validateHmac(query: URLSearchParams, secret: string): boolean {
  const provided = query.get("hmac");
  if (!provided) return false;
  const pairs: string[] = [];
  for (const [k, v] of query.entries()) {
    if (k === "hmac") continue;
    pairs.push(`${k}=${v}`);
  }
  pairs.sort();
  return safeEqualHex(provided, hmacHex(pairs.join("&"), secret));
}

export function mapTokenResponse(
  shop: string,
  data: Record<string, unknown>,
): TokenPayload {
  const now = Date.now() / 1000;
  const creds: TokenPayload = { shop, access_token: String(data.access_token ?? "") };
  if (data.expires_in != null) {
    creds.expires_at = now + Number(data.expires_in);
  }
  if (data.refresh_token) {
    creds.refresh_token = String(data.refresh_token);
  }
  if (data.refresh_token_expires_in != null) {
    creds.refresh_token_expires_at = now + Number(data.refresh_token_expires_in);
  }
  return creds;
}

async function postAccessToken(
  shop: string,
  body: Record<string, string>,
): Promise<TokenPayload> {
  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Shopify token request failed (${res.status}): ${text}`);
  }
  const data = (await res.json()) as Record<string, unknown>;
  return mapTokenResponse(shop, data);
}

export async function exchangeCode(shop: string, code: string): Promise<TokenPayload> {
  const { clientId, clientSecret } = shopifyConfig();
  return postAccessToken(shop, {
    client_id: clientId,
    client_secret: clientSecret,
    code,
    expiring: "1",
  });
}

export async function refreshOfflineToken(
  shop: string,
  refreshToken: string,
  creds: { clientId: string; clientSecret: string },
): Promise<TokenPayload> {
  return postAccessToken(shop, {
    client_id: creds.clientId,
    client_secret: creds.clientSecret,
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
}

export function refreshCredentials(
  payload: TokenPayload,
): { clientId: string; clientSecret: string } | null {
  if (payload.client_id && payload.client_secret) {
    return { clientId: payload.client_id, clientSecret: payload.client_secret };
  }
  let env: { clientId: string; clientSecret: string };
  try {
    const cfg = shopifyConfig();
    env = { clientId: cfg.clientId, clientSecret: cfg.clientSecret };
  } catch {
    return null;
  }
  if (payload.source === "manual" && payload.client_id && payload.client_id !== env.clientId) {
    return null;
  }
  return env;
}

export function canAutoRefresh(payload: TokenPayload): boolean {
  return Boolean(payload.refresh_token) && refreshCredentials(payload) !== null;
}

export function generateNonce(): string {
  return crypto.randomBytes(16).toString("hex");
}
