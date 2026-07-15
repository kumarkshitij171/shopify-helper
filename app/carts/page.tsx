"use client";

import { useState } from "react";
import ResourceView from "@/components/resource-view";
import type {
  ShopifyAddress,
  ShopifyCheckout,
} from "@/lib/shopify/client";

function money(amount?: string, currency?: string): string {
  if (amount == null) return "—";
  return `${amount}${currency ? ` ${currency}` : ""}`;
}

function idleTime(iso?: string): string {
  if (!iso) return "—";
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 0) return "just now";
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${mins || 1} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m`;
  const days = Math.floor(hrs / 24);
  return `${days}d ${hrs % 24}h`;
}

function customerName(c: ShopifyCheckout): string {
  const n = [c.customer?.first_name, c.customer?.last_name]
    .filter(Boolean)
    .join(" ");
  return n || c.email || "Guest";
}

function itemCount(c: ShopifyCheckout): number {
  return c.line_items?.reduce((n, li) => n + li.quantity, 0) ?? 0;
}

function shippingSummary(c: ShopifyCheckout): string {
  const line = c.shipping_lines?.[0];
  if (!line) return "—";
  return `${line.title} · ${money(line.price, c.currency)}`;
}

function deliveryEstimate(c: ShopifyCheckout): string {
  const range = c.shipping_lines?.[0]?.delivery_expectation_range;
  if (!range || range.length < 2) return "—";
  const days = range.map((s) => Math.round(s / 86400));
  return days[0] === days[1] ? `${days[0]} days` : `${days[0]}–${days[1]} days`;
}

function formatAddress(a?: ShopifyAddress | null): string {
  if (!a) return "—";
  return [a.address1, a.address2, a.city, a.province, a.zip, a.country]
    .filter(Boolean)
    .join(", ");
}

function DetailPoint({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[11px] uppercase tracking-wide text-zinc-400">{label}</dt>
      <dd className="text-sm text-zinc-800 dark:text-zinc-200 break-words">
        {value}
      </dd>
    </div>
  );
}

function CartRow({ cart }: { cart: ShopifyCheckout }) {
  const [open, setOpen] = useState(false);
  const items = cart.line_items ?? [];

  return (
    <div className="rounded-xl border border-black/8 dark:border-white/15 bg-white dark:bg-black overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-4 px-4 py-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900/50"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`text-zinc-400 transition-transform shrink-0 ${
            open ? "rotate-90" : ""
          }`}
        >
          <path d="m9 18 6-6-6-6" />
        </svg>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-black dark:text-zinc-50 truncate">
            {customerName(cart)}
            {cart.name && (
              <span className="ml-2 text-xs text-zinc-400">{cart.name}</span>
            )}
          </div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
            {itemCount(cart)} item{itemCount(cart) === 1 ? "" : "s"} ·{" "}
            {cart.email || "no email"}
          </div>
        </div>
        <div className="hidden sm:flex flex-col items-end shrink-0">
          <span className="text-xs text-zinc-400">idle</span>
          <span className="text-sm text-amber-600 dark:text-amber-400 font-medium">
            {idleTime(cart.updated_at ?? cart.created_at)}
          </span>
        </div>
        <div className="text-sm font-semibold text-black dark:text-zinc-50 w-28 text-right shrink-0">
          {money(cart.total_price, cart.currency)}
        </div>
      </button>

      {open && (
        <div className="border-t border-black/8 dark:border-white/10 px-4 py-4 flex flex-col gap-5 bg-zinc-50/60 dark:bg-zinc-900/30">
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <DetailPoint label="Customer" value={customerName(cart)} />
            <DetailPoint label="Email" value={cart.email || "—"} />
            <DetailPoint
              label="Idle time"
              value={idleTime(cart.updated_at ?? cart.created_at)}
            />
            <DetailPoint
              label="Status"
              value={cart.completed_at ? "Completed" : "Abandoned"}
            />
            <DetailPoint
              label="Created"
              value={new Date(cart.created_at).toLocaleString()}
            />
            <DetailPoint
              label="Last updated"
              value={
                cart.updated_at
                  ? new Date(cart.updated_at).toLocaleString()
                  : "—"
              }
            />
            <DetailPoint label="Shipping" value={shippingSummary(cart)} />
            <DetailPoint label="Delivery est." value={deliveryEstimate(cart)} />
            <DetailPoint
              label="Items subtotal"
              value={money(cart.total_line_items_price, cart.currency)}
            />
            <DetailPoint
              label="Discounts"
              value={money(cart.total_discounts, cart.currency)}
            />
            <DetailPoint label="Tax" value={money(cart.total_tax, cart.currency)} />
            <DetailPoint
              label="Total"
              value={money(cart.total_price, cart.currency)}
            />
            <DetailPoint
              label="Prior orders"
              value={cart.customer?.orders_count ?? "—"}
            />
            <DetailPoint
              label="Ship to"
              value={formatAddress(cart.shipping_address)}
            />
          </dl>

          <div>
            <h3 className="text-xs uppercase tracking-wide text-zinc-400 mb-2">
              Products ({items.length})
            </h3>
            {items.length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                No line items.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-black/8 dark:border-white/10 bg-white dark:bg-black">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400 border-b border-black/8 dark:border-white/10">
                      <th className="px-3 py-2 font-medium">Product</th>
                      <th className="px-3 py-2 font-medium">SKU</th>
                      <th className="px-3 py-2 font-medium">Vendor</th>
                      <th className="px-3 py-2 font-medium text-right">Qty</th>
                      <th className="px-3 py-2 font-medium text-right">Price</th>
                      <th className="px-3 py-2 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((li, i) => (
                      <tr
                        key={i}
                        className="border-b border-black/5 dark:border-white/5 last:border-0"
                      >
                        <td className="px-3 py-2">
                          <div className="text-zinc-800 dark:text-zinc-200">
                            {li.title}
                          </div>
                          {li.variant_title && (
                            <div className="text-xs text-zinc-400">
                              {li.variant_title}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-zinc-500 dark:text-zinc-400">
                          {li.sku || "—"}
                        </td>
                        <td className="px-3 py-2 text-zinc-500 dark:text-zinc-400">
                          {li.vendor || "—"}
                        </td>
                        <td className="px-3 py-2 text-right text-zinc-800 dark:text-zinc-200">
                          {li.quantity}
                        </td>
                        <td className="px-3 py-2 text-right text-zinc-800 dark:text-zinc-200">
                          {money(li.price ?? li.variant_price, cart.currency)}
                        </td>
                        <td className="px-3 py-2 text-right font-medium text-zinc-900 dark:text-zinc-50">
                          {money(
                            li.line_price ??
                              (Number(li.price) * li.quantity).toFixed(2),
                            cart.currency,
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {cart.abandoned_checkout_url && (
            <a
              href={cart.abandoned_checkout_url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-fit text-sm text-blue-600 dark:text-blue-400 underline"
            >
              Open recovery link →
            </a>
          )}
        </div>
      )}
    </div>
  );
}

export default function CartsPage() {
  return (
    <ResourceView<ShopifyCheckout>
      title="Carts"
      endpoint="/marketplace/SHOPIFY/checkouts"
      dataKey="checkouts"
      render={(carts) => (
        <div className="flex flex-col gap-3">
          {carts.map((cart) => (
            <CartRow key={cart.id} cart={cart} />
          ))}
        </div>
      )}
    />
  );
}
