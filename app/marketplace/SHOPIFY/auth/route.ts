import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  OAUTH_NONCE_COOKIE,
  OAUTH_NONCE_TTL_SECONDS,
  sanitizeScopes,
  shopifyConfig,
} from "@/lib/shopify/constants";
import {
  buildAuthUrl,
  createSignedState,
  generateNonce,
  validateShop,
} from "@/lib/shopify/oauth";
import { getSession } from "@/lib/session";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in with Google first" }, { status: 401 });
  }

  const shopParam = request.nextUrl.searchParams.get("shop");
  if (!shopParam) {
    return NextResponse.json({ error: "Missing 'shop' query param" }, { status: 400 });
  }

  let shop: string;
  try {
    shop = validateShop(shopParam);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }

  let clientSecret: string;
  try {
    ({ clientSecret } = shopifyConfig());
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }

  const scopes = sanitizeScopes(request.nextUrl.searchParams.get("scopes"));
  const nonce = generateNonce();
  const state = createSignedState(shop, nonce, session.userId, clientSecret);

  const cookieStore = await cookies();
  cookieStore.set(OAUTH_NONCE_COOKIE, nonce, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: OAUTH_NONCE_TTL_SECONDS,
  });

  return NextResponse.redirect(buildAuthUrl(shop, scopes, state));
}
