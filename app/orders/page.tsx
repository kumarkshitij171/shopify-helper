"use client";

import { useState } from "react";
import ResourceView from "@/components/resource-view";
import {
  formatMoney,
  Icon,
  LineItemsTable,
  relativeDate,
  StatTiles,
  StatusPill,
  type Stat,
  type Tone,
} from "@/components/ui";
import type { ShopifyOrder } from "@/lib/shopify/client";

function paymentTone(status: string | null): Tone {
  switch (status) {
    case "paid":
      return "green";
    case "pending":
    case "authorized":
    case "partially_paid":
      return "amber";
    case "refunded":
    case "partially_refunded":
      return "blue";
    default:
      return "zinc";
  }
}

function fulfillmentTone(status: string | null): Tone {
  switch (status) {
    case "fulfilled":
      return "green";
    case "partial":
      return "amber";
    default:
      return "zinc";
  }
}

function OrderRow({ order }: { order: ShopifyOrder }) {
  const [open, setOpen] = useState(false);
  const items = order.line_items ?? [];
  const itemCount = items.reduce((n, li) => n + li.quantity, 0);

  return (
    <div className="overflow-hidden rounded-2xl border border-black/8 bg-white dark:border-white/10 dark:bg-zinc-950">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900/50"
      >
        <span
          className={`shrink-0 text-zinc-400 transition-transform ${open ? "rotate-90" : ""}`}
        >
          <Icon path={<path d="m9 18 6-6-6-6" />} size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-semibold text-black dark:text-zinc-50">
              {order.name}
            </span>
            <span className="text-xs text-zinc-400">
              {relativeDate(order.created_at)}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <StatusPill tone={paymentTone(order.financial_status)}>
              {order.financial_status || "—"}
            </StatusPill>
            <StatusPill tone={fulfillmentTone(order.fulfillment_status)}>
              {order.fulfillment_status || "unfulfilled"}
            </StatusPill>
            <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              {itemCount > 0 && `${itemCount} item${itemCount === 1 ? "" : "s"} · `}
              {order.email || "no email"}
            </span>
          </div>
        </div>
        <div className="shrink-0 text-right text-sm font-semibold tabular-nums text-black dark:text-zinc-50">
          {formatMoney(order.total_price, order.currency)}
        </div>
      </button>

      {open && (
        <div className="flex flex-col gap-4 border-t border-black/8 bg-zinc-50/60 px-4 py-4 dark:border-white/10 dark:bg-zinc-900/30">
          <div>
            <h3 className="mb-2 text-xs uppercase tracking-wide text-zinc-400">
              Products ({items.length})
            </h3>
            <LineItemsTable items={items} currency={order.currency} />
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:w-64 sm:justify-self-end">
            {[
              { label: "Subtotal", value: order.subtotal_price },
              { label: "Discounts", value: order.total_discounts },
              { label: "Tax", value: order.total_tax },
              { label: "Total", value: order.total_price },
            ].map((r) => (
              <div key={r.label} className="contents">
                <dt className="text-zinc-500 dark:text-zinc-400">{r.label}</dt>
                <dd className="text-right tabular-nums text-zinc-800 dark:text-zinc-200">
                  {formatMoney(r.value, order.currency)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}

function OrdersView({ orders }: { orders: ShopifyOrder[] }) {
  const currency = orders[0]?.currency;
  const revenue = orders.reduce(
    (sum, o) => sum + (parseFloat(o.total_price) || 0),
    0,
  );
  const paid = orders.filter((o) => o.financial_status === "paid").length;
  const fulfilled = orders.filter(
    (o) => o.fulfillment_status === "fulfilled",
  ).length;

  const stats: Stat[] = [
    {
      label: "Orders",
      value: orders.length,
      icon: <Icon path={<><path d="M8 2v4M16 2v4" /><rect width="18" height="18" x="3" y="4" rx="2" /><path d="M3 10h18" /></>} />,
    },
    { label: "Revenue", value: formatMoney(revenue, currency) },
    {
      label: "Paid",
      value: paid,
      hint: orders.length ? `${Math.round((paid / orders.length) * 100)}% of orders` : undefined,
    },
    {
      label: "Fulfilled",
      value: fulfilled,
      hint: orders.length ? `${Math.round((fulfilled / orders.length) * 100)}% shipped` : undefined,
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <StatTiles stats={stats} />
      <div className="flex flex-col gap-3">
        {orders.map((o) => (
          <OrderRow key={o.id} order={o} />
        ))}
      </div>
    </div>
  );
}

export default function OrdersPage() {
  return (
    <ResourceView<ShopifyOrder>
      title="Orders"
      endpoint="/marketplace/SHOPIFY/orders"
      dataKey="orders"
      paginated
      pageSize={15}
      render={(orders) => <OrdersView orders={orders} />}
    />
  );
}
