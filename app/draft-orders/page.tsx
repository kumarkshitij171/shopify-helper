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
import type { ShopifyDraftOrder } from "@/lib/shopify/client";

const STATUS: Record<string, { label: string; tone: Tone }> = {
  open: { label: "Open", tone: "blue" },
  invoice_sent: { label: "Invoice sent", tone: "amber" },
  completed: { label: "Completed", tone: "green" },
};

function customerLabel(d: ShopifyDraftOrder): string {
  return (
    d.email ||
    d.customer?.email ||
    [d.customer?.first_name, d.customer?.last_name].filter(Boolean).join(" ") ||
    "No customer"
  );
}

function DraftRow({ draft }: { draft: ShopifyDraftOrder }) {
  const [open, setOpen] = useState(false);
  const status = STATUS[draft.status] ?? { label: draft.status, tone: "zinc" as Tone };
  const items = draft.line_items ?? [];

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
              {draft.name}
            </span>
            <span className="text-xs text-zinc-400">
              {relativeDate(draft.created_at)}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <StatusPill tone={status.tone}>{status.label}</StatusPill>
            <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              {items.length > 0 &&
                `${items.length} item${items.length === 1 ? "" : "s"} · `}
              {customerLabel(draft)}
            </span>
          </div>
        </div>
        <div className="shrink-0 text-right text-sm font-semibold tabular-nums text-black dark:text-zinc-50">
          {formatMoney(draft.total_price, draft.currency)}
        </div>
      </button>

      {open && (
        <div className="flex flex-col gap-4 border-t border-black/8 bg-zinc-50/60 px-4 py-4 dark:border-white/10 dark:bg-zinc-900/30">
          <div>
            <h3 className="mb-2 text-xs uppercase tracking-wide text-zinc-400">
              Products ({items.length})
            </h3>
            <LineItemsTable items={items} currency={draft.currency} />
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:w-64 sm:justify-self-end">
            {[
              { label: "Subtotal", value: draft.subtotal_price },
              { label: "Tax", value: draft.total_tax },
              { label: "Total", value: draft.total_price },
            ].map((r) => (
              <div key={r.label} className="contents">
                <dt className="text-zinc-500 dark:text-zinc-400">{r.label}</dt>
                <dd className="text-right tabular-nums text-zinc-800 dark:text-zinc-200">
                  {formatMoney(r.value, draft.currency)}
                </dd>
              </div>
            ))}
          </dl>
          {draft.invoice_url && (
            <a
              href={draft.invoice_url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-fit text-sm font-medium text-emerald-600 hover:underline dark:text-emerald-400"
            >
              Open invoice →
            </a>
          )}
        </div>
      )}
    </div>
  );
}

function DraftOrdersView({ drafts }: { drafts: ShopifyDraftOrder[] }) {
  const currency = drafts[0]?.currency;
  const open = drafts.filter((d) => d.status === "open").length;
  const value = drafts.reduce(
    (sum, d) => sum + (parseFloat(d.total_price) || 0),
    0,
  );
  const items = drafts.reduce((sum, d) => sum + (d.line_items?.length ?? 0), 0);

  const stats: Stat[] = [
    {
      label: "Drafts",
      value: drafts.length,
      icon: <Icon path={<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></>} />,
    },
    { label: "Open", value: open },
    { label: "Total value", value: formatMoney(value, currency) },
    { label: "Line items", value: items },
  ];

  return (
    <div className="flex flex-col gap-5">
      <StatTiles stats={stats} />
      <div className="flex flex-col gap-3">
        {drafts.map((d) => (
          <DraftRow key={d.id} draft={d} />
        ))}
      </div>
    </div>
  );
}

export default function DraftOrdersPage() {
  return (
    <ResourceView<ShopifyDraftOrder>
      title="Draft Orders"
      endpoint="/marketplace/SHOPIFY/draft-orders"
      dataKey="draft_orders"
      paginated
      pageSize={15}
      render={(drafts) => <DraftOrdersView drafts={drafts} />}
    />
  );
}
