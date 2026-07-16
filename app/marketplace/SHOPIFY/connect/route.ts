import { NextResponse, type NextRequest } from "next/server";
import { fetchAccessScopes } from "@/lib/shopify/client";
import {
  refreshCredentials,
  refreshOfflineToken,
  validateShop,
} from "@/lib/shopify/oauth";
import { saveToken, type TokenPayload } from "@/lib/shopify/store";
import { getSession } from "@/lib/session";

function optionalEpoch(value: unknown): number | undefined {
  if (value == null) return undefined;
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new Error("expires_at fields must be numeric epoch seconds");
  }
  return num;
}

function isExpired(expiresAt?: number): boolean {
  return expiresAt != null && expiresAt * 1000 <= Date.now();
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in with Google first" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Expected a JSON token payload" }, { status: 400 });
  }

  const accessToken = body.access_token;
  if (typeof accessToken !== "string" || accessToken.trim() === "") {
    return NextResponse.json(
      { error: "Payload is missing 'access_token'" },
      { status: 400 },
    );
  }

  let shop: string;
  try {
    shop = validateShop(String(body.shop ?? ""));
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }

  const optionalString = (value: unknown): string | undefined =>
    typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;

  let payload: TokenPayload;
  try {
    payload = {
      shop,
      access_token: accessToken.trim(),
      expires_at: optionalEpoch(body.expires_at),
      refresh_token: optionalString(body.refresh_token),
      refresh_token_expires_at: optionalEpoch(body.refresh_token_expires_at),
      source: "manual",
      client_id: optionalString(body.client_id),
      client_secret: optionalString(body.client_secret),
    };
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }

  async function rotateWithRefreshToken(): Promise<string | null> {
    if (!payload.refresh_token) return "Access token expired and no refresh_token was provided";
    const creds = refreshCredentials(payload);
    if (!creds) {
      return "Access token expired. This token was issued by a different app — provide that app's client_id and client_secret to refresh it.";
    }
    try {
      const rotated = await refreshOfflineToken(payload.shop, payload.refresh_token, creds);
      payload.access_token = rotated.access_token;
      payload.expires_at = rotated.expires_at;
      if (rotated.refresh_token) payload.refresh_token = rotated.refresh_token;
      if (rotated.refresh_token_expires_at != null) {
        payload.refresh_token_expires_at = rotated.refresh_token_expires_at;
      }
      return null;
    } catch (err) {
      return `Refresh token is invalid: ${(err as Error).message}`;
    }
  }

  if (isExpired(payload.expires_at)) {
    const refreshError = await rotateWithRefreshToken();
    if (refreshError) {
      return NextResponse.json({ error: refreshError }, { status: 400 });
    }
  }

  try {
    payload.scopes = await fetchAccessScopes(payload.shop, payload.access_token);
  } catch (firstErr) {
    const refreshError = await rotateWithRefreshToken();
    if (refreshError) {
      return NextResponse.json(
        { error: (firstErr as Error).message },
        { status: 502 },
      );
    }
    try {
      payload.scopes = await fetchAccessScopes(payload.shop, payload.access_token);
    } catch (err) {
      return NextResponse.json({ error: (err as Error).message }, { status: 502 });
    }
  }

  await saveToken(session.userId, payload);

  return NextResponse.json({
    shop: payload.shop,
    expires_at: payload.expires_at,
    refresh_token_expires_at: payload.refresh_token_expires_at,
    scopes: payload.scopes,
  });
}
