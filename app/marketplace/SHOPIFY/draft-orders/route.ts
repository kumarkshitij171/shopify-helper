import { NextResponse } from "next/server";
import { fetchDraftOrders } from "@/lib/shopify/client";
import { getToken } from "@/lib/shopify/store";
import { getSession } from "@/lib/session";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const token = await getToken(session.userId);
  if (!token) {
    return NextResponse.json({ error: "No connected shop found" }, { status: 404 });
  }

  try {
    const draftOrders = await fetchDraftOrders(token.shop, token.access_token);
    return NextResponse.json({ shop: token.shop, draft_orders: draftOrders });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
