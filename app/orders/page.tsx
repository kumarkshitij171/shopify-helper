"use client";

import DataTable, { type Column } from "@/components/data-table";
import ResourceView from "@/components/resource-view";
import type { ShopifyOrder } from "@/lib/shopify/client";

const columns: Column<ShopifyOrder>[] = [
  { header: "Order", cell: (o) => o.name },
  { header: "Customer", cell: (o) => o.email || "—" },
  { header: "Payment", cell: (o) => o.financial_status || "—" },
  { header: "Fulfillment", cell: (o) => o.fulfillment_status || "unfulfilled" },
  {
    header: "Total",
    cell: (o) => `${o.total_price} ${o.currency}`,
    align: "right",
  },
  {
    header: "Created",
    cell: (o) => new Date(o.created_at).toLocaleDateString(),
    align: "right",
  },
];

export default function OrdersPage() {
  return (
    <ResourceView<ShopifyOrder>
      title="Orders"
      endpoint="/marketplace/SHOPIFY/orders"
      dataKey="orders"
      render={(rows) => <DataTable columns={columns} rows={rows} />}
    />
  );
}
