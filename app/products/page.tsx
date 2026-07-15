"use client";

import { useState } from "react";
import ResourceView from "@/components/resource-view";
import type { ShopifyProduct, ShopifyVariant } from "@/lib/shopify/client";

function variantOptionLabel(v: ShopifyVariant): string {
  const opts = [v.option1, v.option2, v.option3].filter(
    (o): o is string => !!o && o !== "Default Title",
  );
  return opts.length > 0 ? opts.join(" / ") : v.title;
}

function priceSummary(variants: ShopifyVariant[]): string {
  const prices = variants
    .map((v) => parseFloat(v.price))
    .filter((n) => Number.isFinite(n));
  if (prices.length === 0) return "—";
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? min.toFixed(2) : `${min.toFixed(2)} – ${max.toFixed(2)}`;
}

function ProductCard({ product }: { product: ShopifyProduct }) {
  const variants = product.variants ?? [];
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col rounded-lg border border-black/8 dark:border-white/15 overflow-hidden bg-white dark:bg-black">
      <div className="aspect-square bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center">
        {product.image?.src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image.src}
            alt={product.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="text-xs text-zinc-400">No image</span>
        )}
      </div>

      <div className="flex flex-col gap-1 p-3">
        <span className="text-sm font-medium text-black dark:text-zinc-50 line-clamp-2">
          {product.title}
        </span>
        <span className="text-xs text-zinc-500 dark:text-zinc-400">
          {product.vendor || product.product_type || "—"}
        </span>
        <span className="text-sm font-semibold text-black dark:text-zinc-50">
          {priceSummary(variants)}
        </span>

        {variants.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="mt-1 flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-black dark:hover:text-zinc-50"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`transition-transform ${open ? "rotate-90" : ""}`}
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
            {variants.length} variant{variants.length > 1 ? "s" : ""}
          </button>
        )}

        {open && (
          <ul className="mt-1 flex flex-col divide-y divide-black/6 dark:divide-white/10 rounded-md border border-black/8 dark:border-white/12">
            {variants.map((v) => {
              const outOfStock =
                typeof v.inventory_quantity === "number" &&
                v.inventory_quantity <= 0;
              return (
                <li
                  key={v.id}
                  className="flex flex-col gap-0.5 px-2 py-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-zinc-800 dark:text-zinc-200 truncate">
                      {variantOptionLabel(v)}
                    </span>
                    <span className="shrink-0 text-zinc-800 dark:text-zinc-200">
                      {v.price}
                      {v.compare_at_price &&
                        parseFloat(v.compare_at_price) >
                          parseFloat(v.price) && (
                          <span className="ml-1 text-zinc-400 line-through">
                            {v.compare_at_price}
                          </span>
                        )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-zinc-500 dark:text-zinc-400">
                    <span className="truncate">{v.sku || "no SKU"}</span>
                    <span
                      className={`shrink-0 ${
                        outOfStock ? "text-red-500 dark:text-red-400" : ""
                      }`}
                    >
                      {typeof v.inventory_quantity === "number"
                        ? `${v.inventory_quantity} in stock`
                        : "—"}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <ResourceView<ShopifyProduct>
      title="Products"
      endpoint="/marketplace/SHOPIFY/products"
      dataKey="products"
      render={(products) => (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    />
  );
}
