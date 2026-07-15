# Shopify Connector POC

A Next.js proof-of-concept that connects to a Shopify store and browses its
data — products, customers, orders, draft orders, and carts — through a small
marketplace connector layer. Access is gated behind Google sign-in, and Shopify
credentials are encrypted at rest in a Postgres-backed vault.

## Features

- **Google sign-in** with an allowlist (`ALLOWED_EMAILS`).
- **Two ways to connect a store**: full Shopify OAuth (pick your scopes), or
  paste an existing access token from a custom/dev app. The Connection page
  includes an inline, method-aware setup guide.
- **Resource browsers** for Products, Customers, Orders, Draft Orders, and Carts,
  built on a shared UI kit (KPI stat tiles, status pills, avatars, money
  formatting) for a consistent look:
  - **Products** — searchable (title / vendor / SKU), status filters
    (active / draft / archived), and per-variant pricing/inventory in a modal.
  - **Customers** — cards with avatar, mobile number, and address; repeat-buyer
    and total-spend stats.
  - **Orders / Draft Orders** — payment & fulfillment status pills with revenue
    and count summaries.
  - **Carts** — expandable rows with customer phone, shipping, line items, and a
    recovery link.
- **Token vault**: access and refresh tokens are AES-256-GCM encrypted at rest
  (stored as `ENC(...)` blobs) and can be revealed in the UI behind a password,
  or refreshed / disconnected.

## Getting Started

### 1. Configure environment

Copy `.env.example` to `.env.local` and fill in the values:

```bash
cp .env.example .env.local
```

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string (token vault storage). |
| `SHOPIFY_CLIENT_ID` / `SHOPIFY_CLIENT_SECRET` | Shopify app credentials for OAuth. |
| `SHOPIFY_REDIRECT_URI` | OAuth callback, e.g. `http://localhost:8002/marketplace/SHOPIFY/auth/callback`. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth credentials for sign-in. |
| `GOOGLE_REDIRECT_URI` | Google callback, e.g. `http://localhost:8002/api/auth/google/callback`. |
| `SESSION_SECRET` | Secret used to sign the session cookie. |
| `SCAI_VAULT_KEY` | AES key used to encrypt credentials at rest. **Required.** |
| `VAULT_PASSWORD` | Password required in the UI to reveal a token payload. |
| `ALLOWED_EMAILS` | Comma-separated allowed emails, or `*` / `all` for everyone. |
| `APP_BASE_URL` | Base URL of the app, e.g. `http://localhost:8002`. |

### 2. Run the dev server

```bash
pnpm install
pnpm dev
```

Open [http://localhost:8002](http://localhost:8002) with your browser.

## Connecting a store

1. Open the **Connection** page (the default route).
2. **Sign in with Google** using an email that's in `ALLOWED_EMAILS`.
3. Connect a store one of two ways:
   - **Connect with Shopify** — enter your shop URL
     (e.g. `my-store.myshopify.com`), select the scopes you need, and approve
     access. Tokens are stored encrypted in the vault.
   - **Provide tokens** — paste a token payload as JSON or fill in the fields.
     Only `shop` and `access_token` are required; custom/dev apps typically have
     no refresh token or expiry.
4. Once connected, the sidebar unlocks the resource pages (Products, Customers,
   Orders, Draft Orders, Carts) and data loads automatically.

## Project layout

```
app/
  page.tsx                     Connection page (sign-in + connect)
  products/ customers/ ...     Resource browser pages
  marketplace/SHOPIFY/         Shopify connector API routes (auth, token, data)
  api/auth/                    Google sign-in + session routes
components/
  ui.tsx                       Shared UI kit (stat tiles, pills, avatar, modal…)
  sidebar.tsx                  Grouped navigation + connection status
  resource-view.tsx            Auth/loading gate + sticky page header
  connection-panel.tsx         Connect flow, setup guide, and token vault
lib/
  db.ts, vault.ts              Postgres pool + AES vault (encrypt/decrypt)
  shopify/                     Shopify client, types, store, and constants
```

## How it works

- Data pages wrap their content in `ResourceView`, which handles the auth/connect
  gates, loading and error states, and the sticky page header. Each page supplies
  a `render` that receives the fetched rows.
- Shopify credentials are stored in a `connector` table as encrypted `ENC(...)`
  strings; `lib/vault.ts` handles encryption and passes non-encrypted values
  through untouched.

## Notes

This project runs on Next.js 16 (App Router) with React 19 and Tailwind CSS 4.
