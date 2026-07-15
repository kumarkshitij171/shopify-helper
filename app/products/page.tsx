"use client";

import { useMemo, useState } from "react";
import ResourceView from "@/components/resource-view";
import {
  formatMoney,
  Icon,
  Modal,
  StatusPill,
  type Tone,
} from "@/components/ui";
import type { ShopifyProduct, ShopifyVariant } from "@/lib/shopify/client";

function variantOptionLabel(v: ShopifyVariant): string {
  const opts = [v.option1, v.option2, v.option3].filter(
    (o): o is string => !!o && o !== "Default Title",
  );
  return opts.length > 0 ? opts.join(" / ") : v.title;
}

function priceRange(variants: ShopifyVariant[]): string {
  const prices = variants
    .map((v) => parseFloat(v.price))
    .filter((n) => Number.isFinite(n));
  if (prices.length === 0) return "—";
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max
    ? formatMoney(min)
    : `${formatMoney(min)} – ${formatMoney(max)}`;
}

function totalInventory(variants: ShopifyVariant[]): number | null {
  const qty = variants
    .map((v) => v.inventory_quantity)
    .filter((n): n is number => typeof n === "number");
  return qty.length === 0 ? null : qty.reduce((a, b) => a + b, 0);
}

const STATUS_TONE: Record<string, Tone> = {
  active: "green",
  draft: "amber",
  archived: "zinc",
};

function ProductCard({ product }: { product: ShopifyProduct }) {
  const variants = product.variants ?? [];
  const [open, setOpen] = useState(false);
  const inventory = totalInventory(variants);
  const soldOut = inventory !== null && inventory <= 0;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex flex-col overflow-hidden rounded-2xl border border-black/8 dark:border-white/12 bg-white dark:bg-zinc-950 text-left transition-shadow hover:shadow-lg hover:shadow-black/5 dark:hover:shadow-black/40"
      >
        <div className="relative flex aspect-square items-center justify-center overflow-hidden bg-zinc-100 dark:bg-zinc-900">
          {product.image?.src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.image.src}
              alt={product.title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <span className="text-xs text-zinc-400">No image</span>
          )}
          <div className="absolute left-2 top-2">
            <StatusPill tone={STATUS_TONE[product.status?.toLowerCase()] ?? "zinc"}>
              {product.status || "unknown"}
            </StatusPill>
          </div>
          {soldOut && (
            <div className="absolute right-2 top-2 rounded-full bg-red-500/90 px-2 py-0.5 text-[10px] font-semibold text-white">
              Sold out
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-1 p-3">
          <span className="line-clamp-2 text-sm font-medium text-black dark:text-zinc-50">
            {product.title}
          </span>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {product.vendor || product.product_type || "—"}
          </span>
          <div className="mt-auto flex items-end justify-between pt-1">
            <span className="text-sm font-semibold text-black dark:text-zinc-50">
              {priceRange(variants)}
            </span>
            {variants.length > 0 && (
              <span className="text-[11px] text-zinc-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                {variants.length} variant{variants.length > 1 ? "s" : ""} →
              </span>
            )}
          </div>
        </div>
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold text-black dark:text-zinc-50">
              {product.title}
            </span>
            <StatusPill tone={STATUS_TONE[product.status?.toLowerCase()] ?? "zinc"}>
              {product.status || "unknown"}
            </StatusPill>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex gap-4">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-900">
              {product.image?.src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={product.image.src}
                  alt={product.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-[10px] text-zinc-400">No image</span>
              )}
            </div>
            <dl className="flex flex-col gap-1 text-sm">
              <div className="flex gap-2">
                <dt className="text-zinc-400">Vendor</dt>
                <dd className="text-zinc-800 dark:text-zinc-200">
                  {product.vendor || "—"}
                </dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-zinc-400">Type</dt>
                <dd className="text-zinc-800 dark:text-zinc-200">
                  {product.product_type || "—"}
                </dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-zinc-400">Price</dt>
                <dd className="font-medium text-black dark:text-zinc-50">
                  {priceRange(variants)}
                </dd>
              </div>
              {inventory !== null && (
                <div className="flex gap-2">
                  <dt className="text-zinc-400">Stock</dt>
                  <dd
                    className={
                      soldOut
                        ? "text-red-500 dark:text-red-400"
                        : "text-zinc-800 dark:text-zinc-200"
                    }
                  >
                    {inventory} in stock
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {variants.length > 0 && (
            <div className="flex flex-col divide-y divide-black/6 dark:divide-white/10 rounded-xl border border-black/8 dark:border-white/12">
              {variants.map((v) => {
                const outOfStock =
                  typeof v.inventory_quantity === "number" &&
                  v.inventory_quantity <= 0;
                const discounted =
                  v.compare_at_price &&
                  parseFloat(v.compare_at_price) > parseFloat(v.price);
                return (
                  <div
                    key={v.id}
                    className="flex flex-col gap-1 px-3 py-2.5 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                        {variantOptionLabel(v)}
                      </span>
                      <span className="shrink-0 text-zinc-800 dark:text-zinc-200">
                        {formatMoney(v.price)}
                        {discounted && (
                          <span className="ml-1.5 text-zinc-400 line-through">
                            {formatMoney(v.compare_at_price)}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <span className="truncate">{v.sku || "no SKU"}</span>
                      <span
                        className={
                          outOfStock ? "text-red-500 dark:text-red-400" : ""
                        }
                      >
                        {typeof v.inventory_quantity === "number"
                          ? `${v.inventory_quantity} in stock`
                          : "—"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}

const STATUS_FILTERS = ["all", "active", "draft", "archived"] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

function ProductGrid({ products }: { products: ShopifyProduct[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: products.length };
    for (const p of products) {
      const s = p.status?.toLowerCase() ?? "unknown";
      c[s] = (c[s] ?? 0) + 1;
    }
    return c;
  }, [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (status !== "all" && p.status?.toLowerCase() !== status) return false;
      if (!q) return true;
      const haystack = [
        p.title,
        p.vendor,
        p.product_type,
        ...(p.variants ?? []).map((v) => v.sku ?? ""),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [products, query, status]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:max-w-xs sm:flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400">
            <Icon path={<><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>} />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, vendors, SKUs…"
            className="h-9 w-full rounded-full border border-black/12 dark:border-white/18 bg-white dark:bg-zinc-950 pl-9 pr-4 text-sm text-black dark:text-zinc-50 placeholder:text-zinc-400 outline-none focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((s) => {
            const active = status === s;
            const count = counts[s] ?? 0;
            if (s !== "all" && count === 0) return null;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`h-8 rounded-full px-3 text-xs font-medium capitalize transition-colors ${
                  active
                    ? "bg-emerald-500/12 text-emerald-700 ring-1 ring-inset ring-emerald-500/30 dark:text-emerald-400"
                    : "text-zinc-600 hover:bg-black/4 dark:text-zinc-400 dark:hover:bg-white/6"
                }`}
              >
                {s}
                <span className="ml-1.5 text-zinc-400">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="py-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
          No products on this page match your filters.
        </p>
      ) : (
        <div className="grid grid-cols-2 items-start gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProductsPage() {
  return (
    <ResourceView<ShopifyProduct>
      title="Products"
      endpoint="/marketplace/SHOPIFY/products"
      dataKey="products"
      paginated
      pageSize={24}
      render={(products) => <ProductGrid products={products} />}
    />
  );
}
