import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  appBaseUrl,
  GOOGLE_STATE_COOKIE,
  isEmailAllowed,
} from "@/lib/shopify/constants";
import {
  exchangeGoogleCode,
  fetchGoogleUser,
} from "@/lib/google/oauth";
import { upsertUser } from "@/lib/users";
import { setSession } from "@/lib/session";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const code = query.get("code");
  const state = query.get("state");

  if (!code || !state) {
    return NextResponse.json({ error: "Missing 'code' or 'state'" }, { status: 400 });
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(GOOGLE_STATE_COOKIE)?.value;
  if (!expectedState || expectedState !== state) {
    return NextResponse.json({ error: "Invalid or expired OAuth session" }, { status: 400 });
  }

  try {
    const tokens = await exchangeGoogleCode(code);
    const user = await fetchGoogleUser(tokens.access_token);

    if (!isEmailAllowed(user.email)) {
      cookieStore.delete(GOOGLE_STATE_COOKIE);
      const denied = new URL("/", appBaseUrl());
      denied.searchParams.set("auth_error", "email_not_allowed");
      return NextResponse.redirect(denied);
    }

    const userId = await upsertUser(user.sub, user.email, user.name, tokens);
    await setSession({ userId, email: user.email, name: user.name });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }

  cookieStore.delete(GOOGLE_STATE_COOKIE);
  return NextResponse.redirect(new URL("/", appBaseUrl()));
}
