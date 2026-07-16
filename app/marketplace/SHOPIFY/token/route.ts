import { NextResponse } from "next/server";
import { fetchAccessScopes } from "@/lib/shopify/client";
import { canAutoRefresh, refreshCredentials, refreshOfflineToken } from "@/lib/shopify/oauth";
import { getToken, saveToken } from "@/lib/shopify/store";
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
    const creds = refreshCredentials(current!);
    if (!creds) return false;
    try {
      const rotated = await refreshOfflineToken(current!.shop, current!.refresh_token, creds);
      rotated.scopes = current!.scopes;
      rotated.source = current!.source;
      rotated.client_id = current!.client_id;
      rotated.client_secret = current!.client_secret;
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

  if (mutated) {
    await saveToken(session.userId, current);
  }

  const status = ok ? "connected" : "needs_action";
  const refreshable = canAutoRefresh(current);
  let reason: string | undefined;
  if (!ok) {
    reason = current.refresh_token
      ? "This token can't be refreshed automatically — it was issued by a different app. Provide that app's credentials to refresh, or disconnect."
      : "This token is no longer valid and has no refresh token. Reconnect the store or disconnect.";
  }

  return NextResponse.json({
    shop: current.shop,
    expires_at: current.expires_at,
    refresh_token_expires_at: current.refresh_token_expires_at,
    scopes: current.scopes,
    source: current.source,
    status,
    refreshable,
    has_refresh_token: Boolean(current.refresh_token),
    reason,
  });
}
