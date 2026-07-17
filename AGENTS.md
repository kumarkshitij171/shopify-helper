<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# AGENTS.md

For the full architecture map, data model, request flows, and gotchas, read [MEMORY.md](MEMORY.md) — it exists so you can start implementing without scanning the whole tree.

## What this project is

A **Shopify Connector POC**. A user signs in with Google (email allowlist), connects a Shopify store (full OAuth *or* by pasting an existing token), and browses the store's **Products, Customers, Orders, Draft Orders, and Carts (abandoned checkouts)** with search, filtering, and pagination. All credentials are encrypted at rest.

## Stack & run

- Next.js 16.2.10 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS **v4**.
- Postgres via `pg` (local Docker container — see MEMORY.md for connection details).
- `pnpm run dev` → http://localhost:8002 · `pnpm run build` · `pnpm run lint`.

## Architecture at a glance

- **Auth**: Google OAuth → signed `session` cookie. Shopify token stored per-user in Postgres, encrypted.
- **Data**: Shopify REST Admin API wrapped in [lib/shopify/client.ts](lib/shopify/client.ts) (cursor pagination via `Link` header).
- **UI**: `app/layout.tsx` (sidebar + main) → each `app/<resource>/page.tsx` renders the shared [components/resource-view.tsx](components/resource-view.tsx), which loads from `/marketplace/SHOPIFY/<resource>` and renders it with primitives from [components/ui.tsx](components/ui.tsx).

## Conventions (follow these)

- **Filtering pattern**: a page's toolbar builds a `params` object → `ResourceView` serializes it to the query string → the API route switches to **filter mode** (pull all pages via a `fetchAll*` walker, filter in memory, disable cursor pagination) when any filter param is present. Mirror this for new filters. See MEMORY.md → "Filtering".
- **Design system**: theme-aware semantic Tailwind tokens in [app/globals.css](app/globals.css) — use `bg-canvas`, `bg-surface`, `text-ink`, `text-muted`, `text-faint`, `border-line`, `bg-sage`/`text-sage`/`bg-sage-soft`, `bg-lav-soft`. They auto-adapt to light/dark, so avoid hard-coded `dark:` color pairs and raw `zinc`/`emerald` in new UI. Display headings and stat numbers use `.font-display` (Fraunces serif); body is Inter.
- **Never commit to git.** Do not run `git commit`, `git push`, or otherwise write to the repo history — leave all changes in the working tree for the user to review and commit themselves.
- **No unnecessary comments.** Only comment genuinely non-obvious logic; match the surrounding low comment density.
- **Secrets never reach the browser.** The client holds a redacted token summary only; full tokens come from `/marketplace/SHOPIFY/reveal` behind a vault password.
- After changes, run `npx tsc --noEmit` and `npx eslint <files>` — keep both clean.
