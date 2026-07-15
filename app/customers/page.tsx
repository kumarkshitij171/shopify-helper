"use client";

import ResourceView from "@/components/resource-view";
import {
  Avatar,
  formatMoney,
  Icon,
  initials,
  relativeDate,
  StatTiles,
  StatusPill,
  type Stat,
} from "@/components/ui";
import type { ShopifyAddress, ShopifyCustomer } from "@/lib/shopify/client";

function customerName(c: ShopifyCustomer): string {
  return [c.first_name, c.last_name].filter(Boolean).join(" ") || "Unnamed";
}

function phoneOf(c: ShopifyCustomer): string | null {
  return c.phone || c.default_address?.phone || null;
}

function formatAddress(a?: ShopifyAddress | null): string | null {
  if (!a) return null;
  const parts = [a.city, a.province, a.zip, a.country].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : null;
}

function CustomerCard({ customer }: { customer: ShopifyCustomer }) {
  const name = customerName(customer);
  const phone = phoneOf(customer);
  const address = formatAddress(customer.default_address);

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-black/8 dark:border-white/10 bg-white dark:bg-zinc-950 p-4">
      <div className="flex items-start gap-3">
        <Avatar label={initials(customer.first_name, customer.last_name) || "?"} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold text-black dark:text-zinc-50">
              {name}
            </span>
            {customer.orders_count > 1 && (
              <StatusPill tone="violet">Repeat</StatusPill>
            )}
          </div>
          <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
            {customer.email || "no email"}
          </span>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-sm font-semibold tabular-nums text-black dark:text-zinc-50">
            {formatMoney(customer.total_spent)}
          </div>
          <div className="text-[11px] text-zinc-400">
            {customer.orders_count} order{customer.orders_count === 1 ? "" : "s"}
          </div>
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-2 border-t border-black/6 dark:border-white/8 pt-3 text-sm sm:grid-cols-2">
        <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
          <span className="text-zinc-400">
            <Icon path={<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />} />
          </span>
          <span className="truncate">{phone || "—"}</span>
        </div>
        <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
          <span className="text-zinc-400">
            <Icon path={<><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></>} />
          </span>
          <span className="truncate">{address || "—"}</span>
        </div>
      </dl>

      <div className="text-[11px] text-zinc-400">
        Customer since {relativeDate(customer.created_at)}
      </div>
    </div>
  );
}

function CustomersView({ customers }: { customers: ShopifyCustomer[] }) {
  const repeat = customers.filter((c) => c.orders_count > 1).length;
  const totalSpent = customers.reduce(
    (sum, c) => sum + (parseFloat(c.total_spent) || 0),
    0,
  );
  const totalOrders = customers.reduce((sum, c) => sum + c.orders_count, 0);

  const stats: Stat[] = [
    {
      label: "Customers",
      value: customers.length,
      icon: <Icon path={<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>} />,
    },
    {
      label: "Repeat buyers",
      value: repeat,
      hint: customers.length ? `${Math.round((repeat / customers.length) * 100)}% of base` : undefined,
    },
    { label: "Total spent", value: formatMoney(totalSpent) },
    {
      label: "Avg orders",
      value: customers.length ? (totalOrders / customers.length).toFixed(1) : "0",
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <StatTiles stats={stats} />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {customers.map((c) => (
          <CustomerCard key={c.id} customer={c} />
        ))}
      </div>
    </div>
  );
}

export default function CustomersPage() {
  return (
    <ResourceView<ShopifyCustomer>
      title="Customers"
      endpoint="/marketplace/SHOPIFY/customers"
      dataKey="customers"
      paginated
      pageSize={12}
      render={(customers) => <CustomersView customers={customers} />}
    />
  );
}
