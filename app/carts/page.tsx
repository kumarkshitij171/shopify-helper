"use client";

import { useState } from "react";
import ResourceView from "@/components/resource-view";
import {
  Avatar,
  formatMoney,
  Icon,
  initials,
  LineItemsTable,
  StatTiles,
  StatusPill,
  type Stat,
} from "@/components/ui";
import type { ShopifyAddress, ShopifyCheckout } from "@/lib/shopify/client";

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

function phoneOf(c: ShopifyCheckout): string {
  return (
    c.phone || c.shipping_address?.phone || c.billing_address?.phone || "—"
  );
}

function itemCount(c: ShopifyCheckout): number {
  return c.line_items?.reduce((n, li) => n + li.quantity, 0) ?? 0;
}

function shippingSummary(c: ShopifyCheckout): string {
  const line = c.shipping_lines?.[0];
  if (!line) return "—";
  return `${line.title} · ${formatMoney(line.price, c.currency)}`;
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

function DetailPoint({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[11px] uppercase tracking-wide text-zinc-400">
        {label}
      </dt>
      <dd className="break-words text-sm text-zinc-800 dark:text-zinc-200">
        {value}
      </dd>
    </div>
  );
}

function CartRow({ cart }: { cart: ShopifyCheckout }) {
  const [open, setOpen] = useState(false);
  const items = cart.line_items ?? [];
  const completed = !!cart.completed_at;

  return (
    <div className="overflow-hidden rounded-2xl border border-black/8 dark:border-white/10 bg-white dark:bg-zinc-950">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900/50"
      >
        <span
          className={`shrink-0 text-zinc-400 transition-transform ${open ? "rotate-90" : ""}`}
        >
          <Icon path={<path d="m9 18 6-6-6-6" />} size={16} />
        </span>
        <Avatar
          label={
            initials(cart.customer?.first_name, cart.customer?.last_name) || "?"
          }
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium text-black dark:text-zinc-50">
              {customerName(cart)}
            </span>
            <StatusPill tone={completed ? "green" : "amber"}>
              {completed ? "Completed" : "Abandoned"}
            </StatusPill>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex shrink-0 items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
              <Icon path={<><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>} size={12} />
              {idleTime(cart.updated_at ?? cart.created_at)} idle
            </span>
            <span className="text-zinc-300 dark:text-zinc-600">·</span>
            <span className="truncate">
              {itemCount(cart)} item{itemCount(cart) === 1 ? "" : "s"} ·{" "}
              {cart.email || "no email"}
            </span>
          </div>
        </div>
        <div className="shrink-0 text-right text-sm font-semibold tabular-nums text-black dark:text-zinc-50">
          {formatMoney(cart.total_price, cart.currency)}
        </div>
      </button>

      {open && (
        <div className="flex flex-col gap-5 border-t border-black/8 dark:border-white/10 bg-zinc-50/60 px-4 py-4 dark:bg-zinc-900/30">
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <DetailPoint label="Customer" value={customerName(cart)} />
            <DetailPoint label="Email" value={cart.email || "—"} />
            <DetailPoint label="Phone" value={phoneOf(cart)} />
            <DetailPoint
              label="Idle time"
              value={idleTime(cart.updated_at ?? cart.created_at)}
            />
            <DetailPoint
              label="Created"
              value={new Date(cart.created_at).toLocaleString()}
            />
            <DetailPoint label="Shipping" value={shippingSummary(cart)} />
            <DetailPoint label="Delivery est." value={deliveryEstimate(cart)} />
            <DetailPoint
              label="Items subtotal"
              value={formatMoney(cart.total_line_items_price, cart.currency)}
            />
            <DetailPoint
              label="Discounts"
              value={formatMoney(cart.total_discounts, cart.currency)}
            />
            <DetailPoint
              label="Tax"
              value={formatMoney(cart.total_tax, cart.currency)}
            />
            <DetailPoint
              label="Total"
              value={formatMoney(cart.total_price, cart.currency)}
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
            <h3 className="mb-2 text-xs uppercase tracking-wide text-zinc-400">
              Products ({items.length})
            </h3>
            <LineItemsTable items={items} currency={cart.currency} />
          </div>

          {cart.abandoned_checkout_url && (
            <a
              href={cart.abandoned_checkout_url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-fit text-sm font-medium text-emerald-600 hover:underline dark:text-emerald-400"
            >
              Open recovery link →
            </a>
          )}
        </div>
      )}
    </div>
  );
}

function CartsView({ carts }: { carts: ShopifyCheckout[] }) {
  const currency = carts[0]?.currency;
  const abandoned = carts.filter((c) => !c.completed_at).length;
  const value = carts.reduce(
    (sum, c) => sum + (parseFloat(c.total_price) || 0),
    0,
  );
  const items = carts.reduce((sum, c) => sum + itemCount(c), 0);

  const stats: Stat[] = [
    {
      label: "Carts",
      value: carts.length,
      icon: <Icon path={<><circle cx="8" cy="21" r="1" /><circle cx="19" cy="21" r="1" /><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" /></>} />,
    },
    { label: "Abandoned", value: abandoned },
    { label: "Cart value", value: formatMoney(value, currency) },
    { label: "Items", value: items },
  ];

  return (
    <div className="flex flex-col gap-5">
      <StatTiles stats={stats} />
      <div className="flex flex-col gap-3">
        {carts.map((cart) => (
          <CartRow key={cart.id} cart={cart} />
        ))}
      </div>
    </div>
  );
}

export default function CartsPage() {
  return (
    <ResourceView<ShopifyCheckout>
      title="Carts"
      endpoint="/marketplace/SHOPIFY/checkouts"
      dataKey="checkouts"
      paginated
      pageSize={15}
      render={(carts) => <CartsView carts={carts} />}
    />
  );
}
