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
  orders_count: number;
  total_spent: string;
  created_at: string;
};

export type ShopifyOrder = {
  id: number;
  name: string;
  email: string | null;
  financial_status: string | null;
  fulfillment_status: string | null;
  total_price: string;
  currency: string;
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
    first_name?: string | null;
    last_name?: string | null;
    email?: string | null;
    orders_count?: number;
    total_spent?: string;
    state?: string;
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

async function adminGet<T>(
  shop: string,
  accessToken: string,
  path: string,
): Promise<T> {
  const url = `https://${shop}/admin/api/${SHOPIFY_API_VERSION}/${path}`;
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
  return (await res.json()) as T;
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
  limit = 24,
): Promise<ShopifyProduct[]> {
  const data = await adminGet<{ products: ShopifyProduct[] }>(
    shop,
    accessToken,
    `products.json?limit=${limit}`,
  );
  return data.products ?? [];
}

export async function fetchCustomers(
  shop: string,
  accessToken: string,
  limit = 50,
): Promise<ShopifyCustomer[]> {
  const data = await adminGet<{ customers: ShopifyCustomer[] }>(
    shop,
    accessToken,
    `customers.json?limit=${limit}`,
  );
  return data.customers ?? [];
}

export async function fetchOrders(
  shop: string,
  accessToken: string,
  limit = 50,
): Promise<ShopifyOrder[]> {
  const data = await adminGet<{ orders: ShopifyOrder[] }>(
    shop,
    accessToken,
    `orders.json?status=any&limit=${limit}`,
  );
  return data.orders ?? [];
}

export async function fetchDraftOrders(
  shop: string,
  accessToken: string,
  limit = 50,
): Promise<ShopifyDraftOrder[]> {
  const data = await adminGet<{ draft_orders: ShopifyDraftOrder[] }>(
    shop,
    accessToken,
    `draft_orders.json?limit=${limit}`,
  );
  return data.draft_orders ?? [];
}

export async function fetchCheckouts(
  shop: string,
  accessToken: string,
  limit = 50,
): Promise<ShopifyCheckout[]> {
  const data = await adminGet<{ checkouts: ShopifyCheckout[] }>(
    shop,
    accessToken,
    `checkouts.json?limit=${limit}`,
  );
  return data.checkouts ?? [];
}
