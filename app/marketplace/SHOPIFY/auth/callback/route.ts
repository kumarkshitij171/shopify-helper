import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  appBaseUrl,
  OAUTH_NONCE_COOKIE,
  shopifyConfig,
} from "@/lib/shopify/constants";
import { fetchAccessScopes } from "@/lib/shopify/client";
import {
  exchangeCode,
  validateHmac,
  validateShop,
  verifyAndDecodeState,
} from "@/lib/shopify/oauth";
import { saveToken } from "@/lib/shopify/store";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const code = query.get("code");
  const state = query.get("state");

  if (!code || !state) {
    return NextResponse.json({ error: "Missing 'code' or 'state'" }, { status: 400 });
  }

  let clientSecret: string;
  try {
    ({ clientSecret } = shopifyConfig());
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }

  let decoded: { shop: string; nonce: string; userId: string };
  try {
    decoded = verifyAndDecodeState(state, clientSecret);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }

  const cookieStore = await cookies();
  const cookieNonce = cookieStore.get(OAUTH_NONCE_COOKIE)?.value;
  if (!cookieNonce || cookieNonce !== decoded.nonce) {
    return NextResponse.json({ error: "Invalid or expired OAuth session" }, { status: 400 });
  }

  if (!validateHmac(query, clientSecret)) {
    return NextResponse.json({ error: "HMAC validation failed" }, { status: 400 });
  }

  let shop: string;
  try {
    shop = validateShop(query.get("shop") ?? "");
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
  if (shop !== decoded.shop) {
    return NextResponse.json({ error: "Shop mismatch" }, { status: 400 });
  }

  try {
    const creds = await exchangeCode(shop, code);
    creds.source = "oauth";
    creds.client_id = shopifyConfig().clientId;
    try {
      creds.scopes = await fetchAccessScopes(shop, creds.access_token);
    } catch {
      // non-fatal
    }
    await saveToken(decoded.userId, creds);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }

  cookieStore.delete(OAUTH_NONCE_COOKIE);

  const redirect = new URL("/", appBaseUrl());
  redirect.searchParams.set("connected", shop);
  return NextResponse.redirect(redirect);
}
