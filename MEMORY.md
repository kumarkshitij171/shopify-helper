# MEMORY.md — project reference

Deep orientation for the Shopify Connector POC. Read this instead of scanning the codebase. Pair with [AGENTS.md](AGENTS.md).

## 1. Purpose

Sign in with Google → connect a Shopify store → browse its data. Two connection methods: full **OAuth**, or **paste a token** (custom/dev-app access token, optionally with refresh token + the issuing app's client credentials). Browse **Products, Customers, Orders, Draft Orders, Carts (abandoned checkouts)** with search / filter / pagination. Credentials are encrypted at rest and never sent to the browser in full.

## 2. Stack

- Next.js 16.2.10 (App Router + Turbopack), React 19, TypeScript.
- Tailwind CSS v4 (config-less; tokens via `@theme` in [app/globals.css](app/globals.css)).
- Postgres via `pg`.
- Dev port **8002**.

## 3. Directory map

```
app/
  layout.tsx            Root shell: sidebar + centered <main>. Injects fonts + theme boot script.
  globals.css           Tailwind v4 import + design tokens (light/dark) + base styles.
  providers.tsx         ConnectionContext: { session, token, loading, reload }. Fetches /api/auth/me + /marketplace/SHOPIFY/token.
  page.tsx              Connection page → renders <ConnectionPanel>.
  products|customers|orders|draft-orders|carts/page.tsx   One page per resource; each renders <ResourceView>.
  api/auth/
    google/route.ts             Start Google OAuth (sets google_oauth_state cookie).
    google/callback/route.ts    Exchange code, allowlist-check, upsert user, set session.
    me/route.ts                 Return current session (401 if none).
    logout/route.ts             Clear session.
  marketplace/SHOPIFY/
    auth/route.ts + auth/callback/route.ts   Shopify OAuth start + callback.
    connect/route.ts            Save a pasted token payload.
    token/route.ts              GET connection summary (status, refreshable, scopes) — validates/refreshes.
    refresh/route.ts            POST force a token refresh (optionally with client_id/secret).
    reveal/route.ts             POST reveal decrypted token (vault password gated).
    disconnect/route.ts         Delete the stored token.
    products|customers|orders|draft-orders|checkouts/route.ts   Data endpoints (auth-gated).
components/
  resource-view.tsx     Generic data loader/renderer (endpoint, dataKey, params, toolbar, pagination).
  connection-panel.tsx  The whole Connection screen (OAuth / paste-token / status / vault). Large.
  sidebar.tsx           Collapsible left nav; gates store tabs until a token exists.
  ui.tsx                Shared primitives — see §8.
  data-table.tsx, spinner.tsx, theme-toggle.tsx
lib/
  session.ts            Signed session cookie (HMAC via SESSION_SECRET). serialize/parse/get/set/clear.
  vault.ts              AES-256-GCM encrypt/decrypt (key from SCAI_VAULT_KEY). Ciphertext wrapped as ENC(...).
  users.ts              upsertUser / getUserById (Postgres users table; Google tokens encrypted).
  db.ts                 pg Pool + ensureSchema (creates users + connector tables). SSL off for localhost.
  google/oauth.ts       Google token exchange + userinfo.
  shopify/
    client.ts           REST Admin API: fetch* + fetchAll* walkers + all Shopify types.
    constants.ts        Scopes, API version (2026-01), cookie names, TTLs, env config helpers.
    oauth.ts            Shopify OAuth: state signing, code exchange, refresh, refreshCredentials/canAutoRefresh.
    store.ts            TokenPayload type + saveToken/getToken/deleteToken.
    db.ts               Connector-table CRUD (encrypts/decrypts the token JSON).
```

## 4. Data model (Postgres, auto-created by `ensureSchema` in lib/db.ts)

- **users**: `id uuid`, `google_sub` (unique), `email`, `name`, `tokens jsonb` (encrypted Google tokens), timestamps.
- **connector**: `id uuid`, `user_id → users`, `type` (`'SHOPIFY'`), `shop`, `data jsonb` (encrypted `TokenPayload`), timestamps, `UNIQUE(user_id, type)`.

Schema is created lazily — every data path calls `ensureSchema()` before querying, so a fresh empty DB self-initializes on first login.

## 5. Auth flow

1. `/api/auth/google` → Google consent (state nonce in `google_oauth_state` cookie).
2. `/api/auth/google/callback` → exchange code, fetch userinfo, `isEmailAllowed` check (`ALLOWED_EMAILS`, `*`/`all` = everyone), `upsertUser`, `setSession`.
3. Session = `base64url(JSON{userId,email,name}) + "." + HMAC(SESSION_SECRET)` in the **httpOnly `session` cookie**, 7-day TTL. No Google token in the browser.

## 6. Shopify connection & refresh

- `TokenPayload` (lib/shopify/store.ts): `shop`, `access_token`, optional `expires_at`, `refresh_token`, `refresh_token_expires_at`, `scopes`, `source` (`oauth`|`manual`), `client_id`, `client_secret`.
- `token/route.ts` returns a **redacted summary** + computed `status` (`connected`|`needs_action`), `refreshable`, `has_refresh_token`, `reason`. It tries to validate the access token (`fetchAccessScopes`) and auto-refresh if expired/invalid.
- **Refresh needs the issuing app's `client_id`/`client_secret`.** `refreshCredentials` uses payload creds if present, else falls back to env `SHOPIFY_CLIENT_ID/SECRET` — but env creds only work for tokens your own app issued. A pasted token from a *different* app can only be refreshed by supplying that app's creds via the paste-token "Enter manually" form. `state`/`refreshable` UI in [components/connection-panel.tsx](components/connection-panel.tsx).

## 7. Data browsing & filtering

- REST via `adminGetPage` in client.ts → `https://{shop}/admin/api/2026-01/{resource}.json`. Cursor pagination parsed from the `Link` header (`page_info`). `page_info` cannot be combined with other query filters.
- Per resource: `fetch{Products,Customers,Orders,DraftOrders,Checkouts}` (one page). Filterable resources also have `fetchAll*` walkers (up to 40 pages / 5000 items at 250/page).
- **Filtering pattern** (the important one):
  1. A page's toolbar holds filter state and builds a `params` object (undefined entries dropped).
  2. `ResourceView` serializes `params` into the request query and refetches from page 1 whenever they change (debounce inputs in the page).
  3. The API route reads those query params. If any filter is present → **filter mode**: call `fetchAll*`, filter in memory, return `nextPageInfo/prevPageInfo: null` (pagination off). Otherwise → normal cursor page.
- **Carts filters** (reference implementation): `idle_min_hours`/`idle_max_hours` (idle = now − `updated_at ?? created_at`), `min_value`/`max_value` (`total_price`), `customer_type` (`registered` = `customer.id` present, `guest` = no customer). All compose in one pass. UI in [app/carts/page.tsx](app/carts/page.tsx) uses a card filter panel with min/max range inputs, a customer segmented toggle, validation (min≤max), active-filter chips, and 400ms debounce.

## 8. Shared UI primitives (components/ui.tsx)

`formatMoney`, `initials`, `relativeDate`, `Avatar`, `StatusPill` (tones: green/amber/red/blue/zinc/violet), `Stat` + `StatTiles`, `Icon` (24×24 stroke SVG; pass `path`), `Modal`, `usePagination` + `Pagination`, `LineItemsTable`. Restyling these restyles every page at once.

## 9. Environment (.env.local)

`DATABASE_URL`, `GOOGLE_CLIENT_ID/SECRET`, `GOOGLE_REDIRECT_URI`, `SHOPIFY_CLIENT_ID/SECRET`, `SHOPIFY_REDIRECT_URI`, `SESSION_SECRET`, `SCAI_VAULT_KEY`, `VAULT_PASSWORD`, `ALLOWED_EMAILS`, `APP_BASE_URL`. Note: **`.env.example` is stale** (its `DATABASE_URL` points at a non-existent local DB).

Local DB is a Docker container `postgres_db` (image `postgres:15`) on host port **5434**: user `testUser`, password `mysecretpassword`, db `netty-db`. lib/db.ts disables SSL for `localhost`/`127.0.0.1` and keeps `rejectUnauthorized:false` for remote (e.g. Supabase).

## 10. Gotchas / lessons

- **Shopify `customer.state` is unreliable** for new/passwordless ("Login with Shop") accounts — it stays `"disabled"` even for real registered customers. Use **`customer.id` presence** to distinguish registered vs guest. (`verified_email` is the stronger "verified" signal.)
- **`page_info` + filters don't mix** in the Shopify REST API — that's why filter mode uses `fetchAll*` + in-memory filtering.
- **Refresh with the right app's creds** (see §6) — env creds refresh only your own app's tokens.
- **DB env drift**: symptoms like `ENOTFOUND host` (placeholder URL), wrong role/casing, or "server does not support SSL" (SSL forced on local) all trace back to `DATABASE_URL`.
- Restart `pnpm run dev` after editing `.env.local` (env is not hot-reloaded); code is.
