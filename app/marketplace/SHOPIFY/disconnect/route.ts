import { NextResponse } from "next/server";
import { deleteToken } from "@/lib/shopify/store";
import { getSession } from "@/lib/session";

export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  await deleteToken(session.userId);
  return NextResponse.json({ ok: true });
}
