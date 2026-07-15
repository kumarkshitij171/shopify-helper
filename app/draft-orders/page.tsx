"use client";

import DataTable, { type Column } from "@/components/data-table";
import ResourceView from "@/components/resource-view";
import type { ShopifyDraftOrder } from "@/lib/shopify/client";

const STATUS_LABEL: Record<string, string> = {
  open: "Open",
  invoice_sent: "Invoice sent",
  completed: "Completed",
};

const columns: Column<ShopifyDraftOrder>[] = [
  { header: "Draft", cell: (d) => d.name },
  {
    header: "Customer",
    cell: (d) =>
      d.email ||
      d.customer?.email ||
      [d.customer?.first_name, d.customer?.last_name].filter(Boolean).join(" ") ||
      "—",
  },
  { header: "Status", cell: (d) => STATUS_LABEL[d.status] ?? d.status },
  { header: "Items", cell: (d) => d.line_items?.length ?? 0, align: "right" },
  {
    header: "Total",
    cell: (d) => `${d.total_price} ${d.currency}`,
    align: "right",
  },
  {
    header: "Created",
    cell: (d) => new Date(d.created_at).toLocaleDateString(),
    align: "right",
  },
];

export default function DraftOrdersPage() {
  return (
    <ResourceView<ShopifyDraftOrder>
      title="Draft Orders"
      endpoint="/marketplace/SHOPIFY/draft-orders"
      dataKey="draft_orders"
      render={(rows) => <DataTable columns={columns} rows={rows} />}
    />
  );
}
