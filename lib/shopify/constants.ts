export const AVAILABLE_SCOPES = [
  { value: "read_products", label: "Read products" },
  { value: "write_products", label: "Write products" },
  { value: "read_orders", label: "Read orders" },
  { value: "write_orders", label: "Write orders" },
  { value: "read_customers", label: "Read customers" },
  { value: "write_customers", label: "Write customers" },
  { value: "read_checkouts", label: "Read checkouts (carts)" },
  { value: "write_checkouts", label: "Write checkouts (carts)" },
  { value: "read_inventory", label: "Read inventory" },
  { value: "write_inventory", label: "Write inventory" },
  { value: "read_draft_orders", label: "Read draft orders" },
  { value: "write_draft_orders", label: "Write draft orders" },
  { value: "read_fulfillments", label: "Read fulfillments" },
] as const;

export const SHOPIFY_SCOPES =
  "read_products,write_products,read_orders,write_orders,read_inventory,write_inventory,read_customers,write_customers,read_checkouts";

export function sanitizeScopes(input: string | null | undefined): string {
  const allowed = new Set<string>(AVAILABLE_SCOPES.map((s) => s.value));
  const picked = (input ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => allowed.has(s));
  return picked.length > 0 ? Array.from(new Set(picked)).join(",") : SHOPIFY_SCOPES;
}

export const SHOPIFY_API_VERSION = "2026-01";

export const CONNECTOR_TYPE = "SHOPIFY";

export const GOOGLE_SCOPES = "openid email profile";

export const OAUTH_NONCE_COOKIE = "shopify_oauth_nonce";

export const GOOGLE_STATE_COOKIE = "google_oauth_state";

export const SESSION_COOKIE = "session";

export const OAUTH_NONCE_TTL_SECONDS = 300;

export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export function shopifyConfig() {
  const clientId = process.env.SHOPIFY_CLIENT_ID;
  const clientSecret = process.env.SHOPIFY_CLIENT_SECRET;
  const redirectUri = process.env.SHOPIFY_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error(
      "Missing Shopify credentials. Set SHOPIFY_CLIENT_ID, SHOPIFY_CLIENT_SECRET, and SHOPIFY_REDIRECT_URI in .env.local",
    );
  }

  return { clientId, clientSecret, redirectUri };
}

export function googleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error(
      "Missing Google credentials. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI in .env.local",
    );
  }

  return { clientId, clientSecret, redirectUri };
}

export function sessionSecret() {
  return (
    process.env.SESSION_SECRET ||
    process.env.GOOGLE_CLIENT_SECRET ||
    "insecure-dev-session-secret"
  );
}

export function appBaseUrl() {
  return process.env.APP_BASE_URL || "http://localhost:8002";
}

export function vaultPassword() {
  return process.env.VAULT_PASSWORD || "test";
}

export function isEmailAllowed(email: string): boolean {
  const raw = process.env.ALLOWED_EMAILS ?? "*";
  const list = raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (list.includes("*") || list.includes("all")) return true;
  return list.includes(email.trim().toLowerCase());
}
