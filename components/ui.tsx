"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { ShopifyLineItem } from "@/lib/shopify/client";

export function formatMoney(
  amount?: string | number | null,
  currency?: string,
): string {
  if (amount == null || amount === "") return "—";
  const n = typeof amount === "number" ? amount : parseFloat(amount);
  if (!Number.isFinite(n)) return "—";
  const formatted = n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency ? `${formatted} ${currency}` : formatted;
}

export function initials(...parts: (string | null | undefined)[]): string {
  const letters = parts
    .filter((p): p is string => !!p && p.trim().length > 0)
    .map((p) => p.trim()[0]?.toUpperCase())
    .filter(Boolean);
  if (letters.length === 0) return "?";
  return letters.slice(0, 2).join("");
}

export function relativeDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  const ms = Date.now() - d.getTime();
  const days = Math.floor(ms / 86400000);
  if (days < 0) return d.toLocaleDateString();
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function Avatar({
  label,
  size = "md",
}: {
  label: string;
  size?: "sm" | "md" | "lg";
}) {
  const dims =
    size === "sm"
      ? "h-8 w-8 text-xs"
      : size === "lg"
        ? "h-12 w-12 text-base"
        : "h-10 w-10 text-sm";
  return (
    <div
      className={`${dims} shrink-0 rounded-full bg-emerald-500 flex items-center justify-center font-semibold text-white`}
    >
      {label}
    </div>
  );
}

export type Tone = "green" | "amber" | "red" | "blue" | "zinc" | "violet";

const TONE_STYLES: Record<Tone, string> = {
  green:
    "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 ring-emerald-500/30",
  amber: "bg-amber-500/12 text-amber-700 dark:text-amber-400 ring-amber-500/30",
  red: "bg-red-500/12 text-red-600 dark:text-red-400 ring-red-500/30",
  blue: "bg-blue-500/12 text-blue-700 dark:text-blue-400 ring-blue-500/30",
  violet:
    "bg-violet-500/12 text-violet-700 dark:text-violet-400 ring-violet-500/30",
  zinc: "bg-zinc-500/12 text-zinc-600 dark:text-zinc-400 ring-zinc-500/30",
};

export function StatusPill({
  tone,
  children,
}: {
  tone: Tone;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${TONE_STYLES[tone]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {children}
    </span>
  );
}

export type Stat = {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
};

export function StatTiles({ stats }: { stats: Stat[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {stats.map((s, i) => (
        <div
          key={i}
          className="rounded-2xl border border-black/8 dark:border-white/10 bg-white dark:bg-zinc-950 p-4"
        >
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
              {s.icon}
              <span className="text-xs font-medium">{s.label}</span>
            </div>
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-black dark:text-zinc-50">
              {s.value}
            </span>
            {s.hint && <span className="text-xs text-zinc-400">{s.hint}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Icon({ path, size = 16 }: { path: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {path}
    </svg>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm p-0 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-black/8 dark:border-white/12 bg-white dark:bg-zinc-950 shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-black/8 dark:border-white/10 px-5 py-3.5">
          <div className="min-w-0 flex-1">{title}</div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
          >
            <Icon path={<path d="M18 6 6 18M6 6l12 12" />} size={18} />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export function usePagination<T>(items: T[], pageSize = 20) {
  const [page, setPage] = useState(1);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const end = Math.min(start + pageSize, total);
  return {
    page: safePage,
    setPage,
    totalPages,
    total,
    start,
    end,
    pageItems: items.slice(start, end),
  };
}

function pageWindow(current: number, total: number): (number | "…")[] {
  const out: (number | "…")[] = [];
  for (let i = Math.max(1, current - 1); i <= Math.min(total, current + 1); i++) {
    out.push(i);
  }
  if (typeof out[0] === "number" && out[0] > 1) {
    if (out[0] > 2) out.unshift("…");
    out.unshift(1);
  }
  const last = out[out.length - 1];
  if (typeof last === "number" && last < total) {
    if (last < total - 1) out.push("…");
    out.push(total);
  }
  return out;
}

export function Pagination({
  page,
  totalPages,
  total,
  start,
  end,
  onChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  start: number;
  end: number;
  onChange: (page: number) => void;
}) {
  if (total === 0 || totalPages <= 1) return null;

  const btn =
    "flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-sm font-medium transition-colors disabled:opacity-40";

  return (
    <div className="flex flex-col items-center justify-between gap-3 pt-1 sm:flex-row">
      <span className="text-xs text-zinc-500 dark:text-zinc-400">
        Showing <span className="tabular-nums">{start + 1}</span>–
        <span className="tabular-nums">{end}</span> of{" "}
        <span className="tabular-nums">{total}</span>
      </span>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          className={`${btn} text-zinc-600 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10`}
          aria-label="Previous page"
        >
          <Icon path={<path d="m15 18-6-6 6-6" />} size={16} />
        </button>
        {pageWindow(page, totalPages).map((p, i) =>
          p === "…" ? (
            <span key={`e${i}`} className="px-1 text-sm text-zinc-400">
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => onChange(p)}
              className={`${btn} ${
                p === page
                  ? "bg-emerald-500/12 text-emerald-700 ring-1 ring-inset ring-emerald-500/30 dark:text-emerald-400"
                  : "text-zinc-600 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10"
              }`}
            >
              {p}
            </button>
          ),
        )}
        <button
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
          className={`${btn} text-zinc-600 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10`}
          aria-label="Next page"
        >
          <Icon path={<path d="m9 18 6-6-6-6" />} size={16} />
        </button>
      </div>
    </div>
  );
}

export function LineItemsTable({
  items,
  currency,
}: {
  items: ShopifyLineItem[];
  currency?: string;
}) {
  if (items.length === 0) {
    return (
      <p className="text-sm text-zinc-500 dark:text-zinc-400">No line items.</p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-black/8 bg-white dark:border-white/10 dark:bg-zinc-950">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-black/8 text-left text-xs uppercase tracking-wide text-zinc-500 dark:border-white/10 dark:text-zinc-400">
            <th className="px-3 py-2 font-medium">Product</th>
            <th className="px-3 py-2 font-medium">SKU</th>
            <th className="px-3 py-2 font-medium">Vendor</th>
            <th className="px-3 py-2 text-right font-medium">Qty</th>
            <th className="px-3 py-2 text-right font-medium">Price</th>
            <th className="px-3 py-2 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {items.map((li, i) => (
            <tr
              key={i}
              className="border-b border-black/5 last:border-0 dark:border-white/5"
            >
              <td className="px-3 py-2">
                <div className="text-zinc-800 dark:text-zinc-200">
                  {li.title}
                </div>
                {li.variant_title && (
                  <div className="text-xs text-zinc-400">{li.variant_title}</div>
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
                {formatMoney(li.price ?? li.variant_price, currency)}
              </td>
              <td className="px-3 py-2 text-right font-medium text-zinc-900 dark:text-zinc-50">
                {formatMoney(
                  li.line_price ??
                    (Number(li.price) * li.quantity).toFixed(2),
                  currency,
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
