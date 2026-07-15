"use client";

import DataTable, { type Column } from "@/components/data-table";
import ResourceView from "@/components/resource-view";
import type { ShopifyCustomer } from "@/lib/shopify/client";

const columns: Column<ShopifyCustomer>[] = [
  {
    header: "Name",
    cell: (c) =>
      [c.first_name, c.last_name].filter(Boolean).join(" ") || "—",
  },
  { header: "Email", cell: (c) => c.email || "—" },
  { header: "Orders", cell: (c) => c.orders_count, align: "right" },
  { header: "Total spent", cell: (c) => c.total_spent, align: "right" },
  {
    header: "Created",
    cell: (c) => new Date(c.created_at).toLocaleDateString(),
    align: "right",
  },
];

export default function CustomersPage() {
  return (
    <ResourceView<ShopifyCustomer>
      title="Customers"
      endpoint="/marketplace/SHOPIFY/customers"
      dataKey="customers"
      render={(rows) => <DataTable columns={columns} rows={rows} />}
    />
  );
}
