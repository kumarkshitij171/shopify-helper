import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  GOOGLE_STATE_COOKIE,
  OAUTH_NONCE_TTL_SECONDS,
} from "@/lib/shopify/constants";
import { buildGoogleAuthUrl, generateState } from "@/lib/google/oauth";

export async function GET() {
  let authUrl: string;
  const state = generateState();
  try {
    authUrl = buildGoogleAuthUrl(state);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }

  const cookieStore = await cookies();
  cookieStore.set(GOOGLE_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: OAUTH_NONCE_TTL_SECONDS,
  });

  return NextResponse.redirect(authUrl);
}
