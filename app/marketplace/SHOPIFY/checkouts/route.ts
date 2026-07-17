import { NextResponse } from "next/server";
import { fetchAllCheckouts, fetchCheckouts } from "@/lib/shopify/client";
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
  const idleMinHours = searchParams.get("idle_min_hours")
    ? Number(searchParams.get("idle_min_hours"))
    : undefined;
  const idleMaxHours = searchParams.get("idle_max_hours")
    ? Number(searchParams.get("idle_max_hours"))
    : undefined;
  const customerType = searchParams.get("customer_type")?.trim().toLowerCase();
  const minValue = searchParams.get("min_value")
    ? Number(searchParams.get("min_value"))
    : undefined;
  const maxValue = searchParams.get("max_value")
    ? Number(searchParams.get("max_value"))
    : undefined;

  try {
    const hasMin = idleMinHours != null && idleMinHours > 0;
    const hasMax = idleMaxHours != null && idleMaxHours > 0;
    const hasCustomerType =
      customerType === "registered" || customerType === "guest";
    const hasMinValue = minValue != null && Number.isFinite(minValue);
    const hasMaxValue = maxValue != null && Number.isFinite(maxValue);
    if (hasMin || hasMax || hasCustomerType || hasMinValue || hasMaxValue) {
      const minMs = hasMin ? idleMinHours * 3_600_000 : null;
      const maxMs = hasMax ? idleMaxHours * 3_600_000 : null;
      const now = Date.now();
      const all = await fetchAllCheckouts(token.shop, token.access_token);
      const matches = all.filter((c) => {
        const ts = new Date(c.updated_at ?? c.created_at).getTime();
        if (!Number.isFinite(ts)) return false;
        const idle = now - ts;
        if (minMs != null && idle < minMs) return false;
        if (maxMs != null && idle > maxMs) return false;
        if (hasCustomerType) {
          const registered = Boolean(c.customer?.id);
          if (customerType === "registered" && !registered) return false;
          if (customerType === "guest" && registered) return false;
        }
        const price = parseFloat(c.total_price) || 0;
        if (hasMinValue && price < minValue) return false;
        if (hasMaxValue && price > maxValue) return false;
        return true;
      });
      return NextResponse.json({
        shop: token.shop,
        checkouts: matches,
        nextPageInfo: null,
        prevPageInfo: null,
      });
    }

    const page = await fetchCheckouts(token.shop, token.access_token, {
      pageInfo,
      limit,
    });
    return NextResponse.json({
      shop: token.shop,
      checkouts: page.items,
      nextPageInfo: page.nextPageInfo,
      prevPageInfo: page.prevPageInfo,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
