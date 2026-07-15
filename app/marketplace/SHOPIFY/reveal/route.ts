import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { vaultPassword } from "@/lib/shopify/constants";
import { getToken } from "@/lib/shopify/store";
import { getSession } from "@/lib/session";

function passwordMatches(input: string): boolean {
  const expected = vaultPassword();
  const a = Buffer.from(input, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { password?: string };
  if (!body.password || !passwordMatches(body.password)) {
    return NextResponse.json({ error: "Invalid password" }, { status: 403 });
  }

  const token = await getToken(session.userId);
  if (!token) {
    return NextResponse.json({ error: "No token found" }, { status: 404 });
  }

  return NextResponse.json({
    shop: token.shop,
    access_token: token.access_token,
    expires_at: token.expires_at,
    refresh_token: token.refresh_token,
    refresh_token_expires_at: token.refresh_token_expires_at,
  });
}
