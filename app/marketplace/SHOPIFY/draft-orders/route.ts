import { NextResponse } from "next/server";
import { fetchDraftOrders } from "@/lib/shopify/client";
import { getToken } from "@/lib/shopify/store";
import { getSession } from "@/lib/session";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const token = await getToken(session.userId);
  if (!token) {
    return NextResponse.json({ error: "No connected shop found" }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const pageInfo = searchParams.get("page_info") ?? undefined;
  const limit = searchParams.get("limit")
    ? Number(searchParams.get("limit"))
    : undefined;

  try {
    const page = await fetchDraftOrders(token.shop, token.access_token, {
      pageInfo,
      limit,
    });
    return NextResponse.json({
      shop: token.shop,
      draft_orders: page.items,
      nextPageInfo: page.nextPageInfo,
      prevPageInfo: page.prevPageInfo,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
