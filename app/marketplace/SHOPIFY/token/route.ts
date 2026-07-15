import { NextResponse } from "next/server";
import { fetchAccessScopes } from "@/lib/shopify/client";
import { refreshOfflineToken } from "@/lib/shopify/oauth";
import { deleteToken, getToken, saveToken } from "@/lib/shopify/store";
import { getSession } from "@/lib/session";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  let current = await getToken(session.userId);
  if (!current) {
    return NextResponse.json({ error: "No token found" }, { status: 404 });
  }

  let mutated = false;
  let refreshed = false;

  async function tryRefresh(): Promise<boolean> {
    if (refreshed || !current!.refresh_token) return false;
    try {
      const rotated = await refreshOfflineToken(current!.shop, current!.refresh_token);
      rotated.scopes = current!.scopes;
      current = rotated;
      mutated = true;
      refreshed = true;
      return true;
    } catch {
      return false;
    }
  }

  async function validate(): Promise<boolean> {
    try {
      const scopes = await fetchAccessScopes(current!.shop, current!.access_token);
      if (scopes.join(",") !== (current!.scopes ?? []).join(",")) {
        current!.scopes = scopes;
        mutated = true;
      }
      return true;
    } catch {
      return false;
    }
  }

  const expired = current.expires_at != null && current.expires_at * 1000 <= Date.now();
  if (expired) {
    await tryRefresh();
  }

  let ok = await validate();
  if (!ok && (await tryRefresh())) {
    ok = await validate();
  }

  if (!ok) {
    await deleteToken(session.userId);
    return NextResponse.json(
      { error: "Token is no longer valid; store disconnected." },
      { status: 404 },
    );
  }

  if (mutated) {
    await saveToken(session.userId, current);
  }

  return NextResponse.json({
    shop: current.shop,
    expires_at: current.expires_at,
    refresh_token_expires_at: current.refresh_token_expires_at,
    scopes: current.scopes,
  });
}
