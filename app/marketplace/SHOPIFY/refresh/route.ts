import { NextResponse, type NextRequest } from "next/server";
import { fetchAccessScopes } from "@/lib/shopify/client";
import { refreshCredentials, refreshOfflineToken } from "@/lib/shopify/oauth";
import { getToken, saveToken, type TokenPayload } from "@/lib/shopify/store";
import { getSession } from "@/lib/session";

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const current = await getToken(session.userId);
  if (!current) {
    return NextResponse.json({ error: "No token found to refresh" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const merged: TokenPayload = { ...current };
  if (body) {
    const clientId = optionalString(body.client_id);
    const clientSecret = optionalString(body.client_secret);
    if (clientId) merged.client_id = clientId;
    if (clientSecret) merged.client_secret = clientSecret;
  }

  if (!merged.refresh_token) {
    return NextResponse.json(
      { error: "Stored token has no refresh_token" },
      { status: 400 },
    );
  }

  const creds = refreshCredentials(merged);
  if (!creds) {
    return NextResponse.json(
      {
        error:
          "This token was issued by a different app. Provide that app's client_id and client_secret to refresh it, or disconnect.",
      },
      { status: 400 },
    );
  }

  try {
    const rotated = await refreshOfflineToken(merged.shop, merged.refresh_token, creds);
    rotated.source = merged.source;
    rotated.client_id = merged.client_id;
    rotated.client_secret = merged.client_secret;
    try {
      rotated.scopes = await fetchAccessScopes(rotated.shop, rotated.access_token);
    } catch {
      rotated.scopes = merged.scopes;
    }
    await saveToken(session.userId, rotated);
    return NextResponse.json({
      shop: rotated.shop,
      expires_at: rotated.expires_at,
      refresh_token_expires_at: rotated.refresh_token_expires_at,
      scopes: rotated.scopes,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
