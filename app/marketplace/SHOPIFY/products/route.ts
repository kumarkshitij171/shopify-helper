import { NextResponse } from "next/server";
import {
  fetchAllProducts,
  fetchProducts,
  type ShopifyProduct,
} from "@/lib/shopify/client";
import { getToken } from "@/lib/shopify/store";
import { getSession } from "@/lib/session";

function matchesQuery(p: ShopifyProduct, q: string): boolean {
  const haystack = [
    p.title,
    p.vendor,
    p.product_type,
    ...(p.variants ?? []).map((v) => v.sku ?? ""),
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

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
  const q = searchParams.get("q")?.trim().toLowerCase();
  const status = searchParams.get("status")?.trim().toLowerCase();
  const pageInfo = searchParams.get("page_info") ?? undefined;
  const limit = searchParams.get("limit")
    ? Number(searchParams.get("limit"))
    : undefined;

  try {
    // Filter mode: search/status runs across the whole catalog, so we pull
    // every page and filter server-side (no cursor pagination in this mode).
    if (q || status) {
      const all = await fetchAllProducts(token.shop, token.access_token);
      let matches = all;
      if (status) matches = matches.filter((p) => p.status?.toLowerCase() === status);
      if (q) matches = matches.filter((p) => matchesQuery(p, q));
      return NextResponse.json({
        shop: token.shop,
        products: matches,
        nextPageInfo: null,
        prevPageInfo: null,
      });
    }

    const page = await fetchProducts(token.shop, token.access_token, {
      pageInfo,
      limit,
    });
    return NextResponse.json({
      shop: token.shop,
      products: page.items,
      nextPageInfo: page.nextPageInfo,
      prevPageInfo: page.prevPageInfo,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
