import { NextResponse } from "next/server";
import { fetchAccessScopes } from "@/lib/shopify/client";
import { refreshOfflineToken } from "@/lib/shopify/oauth";
import { getToken, saveToken } from "@/lib/shopify/store";
import { getSession } from "@/lib/session";

export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const current = await getToken(session.userId);
  if (!current) {
    return NextResponse.json({ error: "No token found to refresh" }, { status: 404 });
  }
  if (!current.refresh_token) {
    return NextResponse.json(
      { error: "Stored token has no refresh_token" },
      { status: 400 },
    );
  }

  try {
    const rotated = await refreshOfflineToken(current.shop, current.refresh_token);
    try {
      rotated.scopes = await fetchAccessScopes(rotated.shop, rotated.access_token);
    } catch {
      rotated.scopes = current.scopes;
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
