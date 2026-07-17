import { SHOPIFY_API_VERSION } from "@/lib/shopify/constants";

export type ShopifyVariant = {
  id: number;
  title: string;
  price: string;
  compare_at_price?: string | null;
  sku?: string | null;
  option1?: string | null;
  option2?: string | null;
  option3?: string | null;
  inventory_quantity?: number;
  inventory_policy?: string;
};

export type ShopifyProductOption = {
  name: string;
  values: string[];
};

export type ShopifyProduct = {
  id: number;
  title: string;
  status: string;
  vendor: string;
  product_type: string;
  image?: { src: string } | null;
  variants?: ShopifyVariant[];
  options?: ShopifyProductOption[];
};

export type ShopifyCustomer = {
  id: number;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  orders_count: number;
  total_spent: string;
  default_address?: ShopifyAddress | null;
  created_at: string;
};

export type ShopifyOrder = {
  id: number;
  name: string;
  email: string | null;
  financial_status: string | null;
  fulfillment_status: string | null;
  total_price: string;
  subtotal_price?: string;
  total_tax?: string;
  total_discounts?: string;
  currency: string;
  line_items?: ShopifyLineItem[];
  created_at: string;
};

export type ShopifyLineItem = {
  title: string;
  variant_title?: string | null;
  quantity: number;
  price: string;
  line_price?: string;
  variant_price?: string;
  sku?: string | null;
  vendor?: string | null;
};

export type ShopifyAddress = {
  name?: string | null;
  address1?: string | null;
  address2?: string | null;
  city?: string | null;
  province?: string | null;
  zip?: string | null;
  country?: string | null;
  phone?: string | null;
};

export type ShopifyShippingLine = {
  title: string;
  price: string;
  delivery_expectation_range?: number[] | null;
};

export type ShopifyCheckout = {
  id: number;
  name?: string;
  token?: string;
  cart_token?: string;
  email: string | null;
  phone?: string | null;
  currency: string;
  subtotal_price?: string;
  total_line_items_price?: string;
  total_discounts?: string;
  total_tax?: string;
  total_price: string;
  total_weight?: number;
  note?: string | null;
  landing_site?: string | null;
  line_items?: ShopifyLineItem[];
  shipping_lines?: ShopifyShippingLine[];
  shipping_address?: ShopifyAddress | null;
  billing_address?: ShopifyAddress | null;
  customer?: {
    id?: number;
    first_name?: string | null;
    last_name?: string | null;
    email?: string | null;
    phone?: string | null;
    orders_count?: number;
    total_spent?: string;
    state?: string;
    verified_email?: boolean;
  } | null;
  created_at: string;
  updated_at?: string;
  completed_at?: string | null;
  abandoned_checkout_url?: string;
};

export type ShopifyDraftOrder = {
  id: number;
  name: string;
  email: string | null;
  currency: string;
  status: string;
  invoice_url?: string | null;
  subtotal_price?: string;
  total_tax?: string;
  total_price: string;
  line_items?: ShopifyLineItem[];
  customer?: {
    first_name?: string | null;
    last_name?: string | null;
    email?: string | null;
  } | null;
  created_at: string;
  updated_at?: string;
  completed_at?: string | null;
};

export type Page<T> = {
  items: T[];
  nextPageInfo: string | null;
  prevPageInfo: string | null;
};

export type PageOpts = { limit?: number; pageInfo?: string };

// Shopify REST paginates via the Link header, e.g.
//   <https://shop/admin/api/.../products.json?limit=50&page_info=abc>; rel="next"
function parseLinkHeader(link: string | null): {
  next: string | null;
  prev: string | null;
} {
  const result = { next: null as string | null, prev: null as string | null };
  if (!link) return result;
  for (const part of link.split(",")) {
    const match = part.match(/<([^>]+)>;\s*rel="?(next|previous)"?/i);
    if (!match) continue;
    const pageInfo = new URL(match[1]).searchParams.get("page_info");
    if (match[2].toLowerCase() === "next") result.next = pageInfo;
    else result.prev = pageInfo;
  }
  return result;
}

async function adminGetPage<T>(
  shop: string,
  accessToken: string,
  resource: string,
  params: Record<string, string>,
): Promise<{ data: T; next: string | null; prev: string | null }> {
  const qs = new URLSearchParams(params).toString();
  const url = `https://${shop}/admin/api/${SHOPIFY_API_VERSION}/${resource}.json?${qs}`;
  const res = await fetch(url, {
    headers: {
      "X-Shopify-Access-Token": accessToken,
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Shopify request failed (${res.status}): ${text}`);
  }
  const data = (await res.json()) as T;
  const { next, prev } = parseLinkHeader(res.headers.get("link"));
  return { data, next, prev };
}

// Unversioned endpoint: returns granted scope handles and rejects invalid tokens.
export async function fetchAccessScopes(
  shop: string,
  accessToken: string,
): Promise<string[]> {
  const res = await fetch(`https://${shop}/admin/oauth/access_scopes.json`, {
    headers: {
      "X-Shopify-Access-Token": accessToken,
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Shopify rejected the token (${res.status}): ${text}`);
  }
  const data = (await res.json()) as {
    access_scopes?: { handle: string }[];
  };
  return (data.access_scopes ?? []).map((s) => s.handle);
}

export async function fetchProducts(
  shop: string,
  accessToken: string,
  opts: PageOpts = {},
): Promise<Page<ShopifyProduct>> {
  const params: Record<string, string> = { limit: String(opts.limit ?? 24) };
  if (opts.pageInfo) params.page_info = opts.pageInfo;
  const { data, next, prev } = await adminGetPage<{
    products: ShopifyProduct[];
  }>(shop, accessToken, "products", params);
  return { items: data.products ?? [], nextPageInfo: next, prevPageInfo: prev };
}

// Walks every cursor page so search/filter can run over the whole catalog.
export async function fetchAllProducts(
  shop: string,
  accessToken: string,
  cap = 5000,
): Promise<ShopifyProduct[]> {
  const all: ShopifyProduct[] = [];
  let pageInfo: string | undefined;
  for (let i = 0; i < 40 && all.length < cap; i++) {
    const page = await fetchProducts(shop, accessToken, {
      limit: 250,
      pageInfo,
    });
    all.push(...page.items);
    if (!page.nextPageInfo) break;
    pageInfo = page.nextPageInfo;
  }
  return all;
}

export async function fetchCustomers(
  shop: string,
  accessToken: string,
  opts: PageOpts = {},
): Promise<Page<ShopifyCustomer>> {
  const params: Record<string, string> = { limit: String(opts.limit ?? 50) };
  if (opts.pageInfo) params.page_info = opts.pageInfo;
  const { data, next, prev } = await adminGetPage<{
    customers: ShopifyCustomer[];
  }>(shop, accessToken, "customers", params);
  return {
    items: data.customers ?? [],
    nextPageInfo: next,
    prevPageInfo: prev,
  };
}

export async function fetchOrders(
  shop: string,
  accessToken: string,
  opts: PageOpts = {},
): Promise<Page<ShopifyOrder>> {
  const params: Record<string, string> = { limit: String(opts.limit ?? 50) };
  // page_info cannot be combined with other filters, so status only goes on
  // the first (cursorless) request.
  if (opts.pageInfo) params.page_info = opts.pageInfo;
  else params.status = "any";
  const { data, next, prev } = await adminGetPage<{ orders: ShopifyOrder[] }>(
    shop,
    accessToken,
    "orders",
    params,
  );
  return { items: data.orders ?? [], nextPageInfo: next, prevPageInfo: prev };
}

export async function fetchDraftOrders(
  shop: string,
  accessToken: string,
  opts: PageOpts = {},
): Promise<Page<ShopifyDraftOrder>> {
  const params: Record<string, string> = { limit: String(opts.limit ?? 50) };
  if (opts.pageInfo) params.page_info = opts.pageInfo;
  const { data, next, prev } = await adminGetPage<{
    draft_orders: ShopifyDraftOrder[];
  }>(shop, accessToken, "draft_orders", params);
  return {
    items: data.draft_orders ?? [],
    nextPageInfo: next,
    prevPageInfo: prev,
  };
}

export async function fetchCheckouts(
  shop: string,
  accessToken: string,
  opts: PageOpts = {},
): Promise<Page<ShopifyCheckout>> {
  const params: Record<string, string> = { limit: String(opts.limit ?? 50) };
  if (opts.pageInfo) params.page_info = opts.pageInfo;
  const { data, next, prev } = await adminGetPage<{
    checkouts: ShopifyCheckout[];
  }>(shop, accessToken, "checkouts", params);
  return {
    items: data.checkouts ?? [],
    nextPageInfo: next,
    prevPageInfo: prev,
  };
}

export async function fetchAllCheckouts(
  shop: string,
  accessToken: string,
  cap = 5000,
): Promise<ShopifyCheckout[]> {
  const all: ShopifyCheckout[] = [];
  let pageInfo: string | undefined;
  for (let i = 0; i < 40 && all.length < cap; i++) {
    const page = await fetchCheckouts(shop, accessToken, {
      limit: 250,
      pageInfo,
    });
    all.push(...page.items);
    if (!page.nextPageInfo) break;
    pageInfo = page.nextPageInfo;
  }
  return all;
}
