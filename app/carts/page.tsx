"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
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

function isRegistered(c: ShopifyCheckout): boolean {
  return Boolean(c.customer?.id);
}

function emailOf(c: ShopifyCheckout): string | null {
  return c.email || c.customer?.email || null;
}

function customerName(c: ShopifyCheckout): string {
  const n = [c.customer?.first_name, c.customer?.last_name]
    .filter(Boolean)
    .join(" ");
  return n || emailOf(c) || phoneOf(c) || (isRegistered(c) ? "Registered customer" : "Guest");
}

function phoneOf(c: ShopifyCheckout): string | null {
  return (
    c.phone ||
    c.customer?.phone ||
    c.shipping_address?.phone ||
    c.billing_address?.phone ||
    null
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
      <dt className="text-[11px] uppercase tracking-wide text-faint">
        {label}
      </dt>
      <dd className="break-words text-sm text-ink">
        {value}
      </dd>
    </div>
  );
}

function CartRow({ cart }: { cart: ShopifyCheckout }) {
  const [open, setOpen] = useState(false);
  const items = cart.line_items ?? [];
  const completed = !!cart.completed_at;
  const registered = isRegistered(cart);
  const verified = Boolean(cart.customer?.verified_email);
  const count = itemCount(cart);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-line-strong">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-muted"
      >
        <span
          className={`shrink-0 text-faint transition-transform ${open ? "rotate-90" : ""}`}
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
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-medium text-ink">
              {customerName(cart)}
            </span>
            <StatusPill tone={completed ? "green" : "amber"}>
              {completed ? "Completed" : "Abandoned"}
            </StatusPill>
            <StatusPill tone={registered ? "blue" : "zinc"}>
              {registered ? "Registered" : "Guest"}
            </StatusPill>
            {verified && (
              <span
                title="Verified email"
                className="inline-flex items-center gap-1 rounded-full bg-sage-soft px-2 py-0.5 text-[11px] font-medium text-sage ring-1 ring-inset ring-sage/25"
              >
                <Icon path={<><path d="M20 6 9 17l-5-5" /></>} size={11} />
                Verified
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <span className="inline-flex shrink-0 items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
              <Icon path={<><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>} size={12} />
              {idleTime(cart.updated_at ?? cart.created_at)} idle
            </span>
            <span className="text-faint">·</span>
            <span className="truncate">
              {count} item{count === 1 ? "" : "s"} · {emailOf(cart) || phoneOf(cart) || "no contact"}
            </span>
          </div>
        </div>
        <div className="shrink-0 text-right text-sm font-semibold tabular-nums text-ink">
          {formatMoney(cart.total_price, cart.currency)}
        </div>
      </button>

      {open && (
        <div className="flex flex-col gap-5 border-t border-line bg-surface-muted px-4 py-4">
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <DetailPoint label="Customer" value={customerName(cart)} />
            <DetailPoint
              label="Account"
              value={registered ? (verified ? "Registered · verified" : "Registered") : "Guest"}
            />
            <DetailPoint label="Email" value={emailOf(cart) || "—"} />
            <DetailPoint label="Phone" value={phoneOf(cart) || "—"} />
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
              label="Total"
              value={formatMoney(cart.total_price, cart.currency)}
            />
            <DetailPoint
              label="Prior orders"
              value={cart.customer?.orders_count ?? "—"}
            />
            <DetailPoint
              label="Total spent"
              value={
                cart.customer?.total_spent
                  ? formatMoney(cart.customer.total_spent, cart.currency)
                  : "—"
              }
            />
            <DetailPoint
              label="Ship to"
              value={formatAddress(cart.shipping_address)}
            />
          </dl>

          <div>
            <h3 className="mb-2 text-xs uppercase tracking-wide text-faint">
              Products ({items.length})
            </h3>
            <LineItemsTable items={items} currency={cart.currency} />
          </div>

          {cart.abandoned_checkout_url && (
            <a
              href={cart.abandoned_checkout_url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-fit text-sm font-medium text-sage hover:underline"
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
  const registered = carts.filter(isRegistered).length;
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
    { label: "Registered", value: `${registered} / ${carts.length}` },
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

type Unit = "h" | "d";
type CustomerType = "all" | "registered" | "guest";

const CUSTOMER_TYPES: { key: CustomerType; label: string }[] = [
  { key: "all", label: "All" },
  { key: "registered", label: "Registered" },
  { key: "guest", label: "Guest" },
];

function toHours(value: string, unit: Unit): number | undefined {
  const n = Number(value);
  if (!value.trim() || !Number.isFinite(n) || n <= 0) return undefined;
  return unit === "d" ? n * 24 : n;
}

function toNumber(value: string): number | undefined {
  const n = Number(value);
  if (!value.trim() || !Number.isFinite(n) || n <= 0) return undefined;
  return n;
}

function useDebounce<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

function fieldClass(invalid: boolean, extra = ""): string {
  const base =
    "h-9 rounded-lg border bg-surface text-sm text-ink outline-none transition-colors focus:ring-2";
  const state = invalid
    ? "border-red-500/60 focus:border-red-500 focus:ring-red-500/20"
    : "border-line focus:border-sage focus:ring-sage/20";
  return `${base} ${state} ${extra}`;
}

function DurationField({
  value,
  unit,
  onValue,
  onUnit,
  placeholder,
  invalid,
}: {
  value: string;
  unit: Unit;
  onValue: (v: string) => void;
  onUnit: (u: Unit) => void;
  placeholder: string;
  invalid: boolean;
}) {
  return (
    <div className="flex items-center">
      <input
        type="number"
        min="0"
        step="1"
        inputMode="numeric"
        value={value}
        onChange={(e) => onValue(e.target.value)}
        placeholder={placeholder}
        className={fieldClass(invalid, "w-14 rounded-r-none border-r-0 px-2.5")}
      />
      <select
        value={unit}
        onChange={(e) => onUnit(e.target.value as Unit)}
        className={fieldClass(
          invalid,
          "rounded-l-none px-1.5 text-xs text-muted",
        )}
      >
        <option value="h">hrs</option>
        <option value="d">days</option>
      </select>
    </div>
  );
}

function MoneyField({
  value,
  onValue,
  placeholder,
  invalid,
}: {
  value: string;
  onValue: (v: string) => void;
  placeholder: string;
  invalid: boolean;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-faint">
        $
      </span>
      <input
        type="number"
        min="0"
        step="0.01"
        inputMode="decimal"
        value={value}
        onChange={(e) => onValue(e.target.value)}
        placeholder={placeholder}
        className={fieldClass(invalid, "w-24 pl-5 pr-2.5")}
      />
    </div>
  );
}

function FieldGroup({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-faint">
        {label}
      </span>
      <div className="flex items-center gap-1.5">{children}</div>
      <span
        className={`flex items-center gap-1 text-[11px] font-medium text-red-500 transition-opacity ${
          error ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <Icon path={<><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></>} size={11} />
        {error ?? "placeholder"}
      </span>
    </div>
  );
}

function FilterChip({
  label,
  onRemove,
}: {
  label: string;
  onRemove: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-sage-soft py-1 pl-2.5 pr-1 text-xs font-medium text-sage ring-1 ring-inset ring-sage/25">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label} filter`}
        className="flex h-4 w-4 items-center justify-center rounded-full transition-colors hover:bg-sage/25"
      >
        <Icon path={<path d="M18 6 6 18M6 6l12 12" />} size={11} />
      </button>
    </span>
  );
}

type CartFilters = {
  idleMin: string;
  idleMinUnit: Unit;
  idleMax: string;
  idleMaxUnit: Unit;
  valueMin: string;
  valueMax: string;
  customer: CustomerType;
};

type FilterErrors = { idle?: string; value?: string };

function validateFilters(f: CartFilters): FilterErrors {
  const errors: FilterErrors = {};
  const iMin = toHours(f.idleMin, f.idleMinUnit);
  const iMax = toHours(f.idleMax, f.idleMaxUnit);
  if (iMin != null && iMax != null && iMin > iMax) {
    errors.idle = "Min must be less than max";
  }
  const vMin = toNumber(f.valueMin);
  const vMax = toNumber(f.valueMax);
  if (vMin != null && vMax != null && vMin > vMax) {
    errors.value = "Min must be less than max";
  }
  return errors;
}

function unitAbbr(unit: Unit): string {
  return unit === "d" ? "d" : "h";
}

function idleChipLabel(f: CartFilters): string {
  const min = f.idleMin.trim() ? `${f.idleMin}${unitAbbr(f.idleMinUnit)}` : null;
  const max = f.idleMax.trim() ? `${f.idleMax}${unitAbbr(f.idleMaxUnit)}` : null;
  if (min && max) return `Idle ${min}–${max}`;
  if (min) return `Idle ≥ ${min}`;
  return `Idle ≤ ${max}`;
}

function valueChipLabel(f: CartFilters): string {
  const min = f.valueMin.trim() ? `$${f.valueMin}` : null;
  const max = f.valueMax.trim() ? `$${f.valueMax}` : null;
  if (min && max) return `Value ${min}–${max}`;
  if (min) return `Value ≥ ${min}`;
  return `Value ≤ ${max}`;
}

function CartsToolbar({
  filters,
  set,
  onClear,
}: {
  filters: CartFilters;
  set: <K extends keyof CartFilters>(key: K, value: CartFilters[K]) => void;
  onClear: () => void;
}) {
  const errors = validateFilters(filters);

  const idleActive =
    filters.idleMin.trim() !== "" || filters.idleMax.trim() !== "";
  const valueActive =
    filters.valueMin.trim() !== "" || filters.valueMax.trim() !== "";
  const customerActive = filters.customer !== "all";
  const activeCount = [idleActive, valueActive, customerActive].filter(
    Boolean,
  ).length;

  const chips: { label: string; onRemove: () => void }[] = [];
  if (idleActive) {
    chips.push({
      label: idleChipLabel(filters),
      onRemove: () => {
        set("idleMin", "");
        set("idleMax", "");
      },
    });
  }
  if (valueActive) {
    chips.push({
      label: valueChipLabel(filters),
      onRemove: () => {
        set("valueMin", "");
        set("valueMax", "");
      },
    });
  }
  if (customerActive) {
    chips.push({
      label: filters.customer === "registered" ? "Registered" : "Guest",
      onRemove: () => set("customer", "all"),
    });
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <span className="text-faint">
            <Icon path={<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" />} size={16} />
          </span>
          Filters
          {activeCount > 0 && (
            <span className="rounded-full bg-sage-soft px-2 py-0.5 text-xs font-medium tabular-nums text-sage ring-1 ring-inset ring-sage/30">
              {activeCount}
            </span>
          )}
        </div>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted transition-colors hover:bg-surface-muted hover:text-ink"
          >
            <Icon path={<><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></>} size={13} />
            Clear all
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-4 border-t border-line pt-4 sm:flex-row sm:flex-wrap sm:items-start sm:gap-x-8">
        <FieldGroup label="Idle time" error={errors.idle}>
          <DurationField
            value={filters.idleMin}
            unit={filters.idleMinUnit}
            onValue={(v) => set("idleMin", v)}
            onUnit={(u) => set("idleMinUnit", u)}
            placeholder="min"
            invalid={!!errors.idle}
          />
          <span className="text-xs text-faint">to</span>
          <DurationField
            value={filters.idleMax}
            unit={filters.idleMaxUnit}
            onValue={(v) => set("idleMax", v)}
            onUnit={(u) => set("idleMaxUnit", u)}
            placeholder="max"
            invalid={!!errors.idle}
          />
        </FieldGroup>

        <FieldGroup label="Cart value" error={errors.value}>
          <MoneyField
            value={filters.valueMin}
            onValue={(v) => set("valueMin", v)}
            placeholder="min"
            invalid={!!errors.value}
          />
          <span className="text-xs text-faint">to</span>
          <MoneyField
            value={filters.valueMax}
            onValue={(v) => set("valueMax", v)}
            placeholder="max"
            invalid={!!errors.value}
          />
        </FieldGroup>

        <FieldGroup label="Customer">
          <div className="flex items-center rounded-lg bg-surface-muted p-0.5">
            {CUSTOMER_TYPES.map((c) => {
              const active = filters.customer === c.key;
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => set("customer", c.key)}
                  className={`h-8 rounded-md px-3 text-xs font-medium transition-colors ${
                    active
                      ? "bg-surface text-sage shadow-sm"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </FieldGroup>
      </div>

      {chips.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
          <span className="text-[11px] font-medium text-faint">Active</span>
          {chips.map((chip) => (
            <FilterChip
              key={chip.label}
              label={chip.label}
              onRemove={chip.onRemove}
            />
          ))}
        </div>
      )}
    </div>
  );
}

const DEFAULT_FILTERS: CartFilters = {
  idleMin: "",
  idleMinUnit: "h",
  idleMax: "",
  idleMaxUnit: "d",
  valueMin: "",
  valueMax: "",
  customer: "all",
};

export default function CartsPage() {
  const [filters, setFilters] = useState<CartFilters>(DEFAULT_FILTERS);

  const set = <K extends keyof CartFilters>(key: K, value: CartFilters[K]) =>
    setFilters((prev) => ({ ...prev, [key]: value }));

  const idleMinHours = toHours(filters.idleMin, filters.idleMinUnit);
  const idleMaxHours = toHours(filters.idleMax, filters.idleMaxUnit);
  const valueMin = toNumber(filters.valueMin);
  const valueMax = toNumber(filters.valueMax);
  const debounced = useDebounce(
    { idleMinHours, idleMaxHours, valueMin, valueMax, customer: filters.customer },
    400,
  );

  const params = useMemo(() => {
    const d = debounced;
    const idleValid = !(
      d.idleMinHours != null &&
      d.idleMaxHours != null &&
      d.idleMinHours > d.idleMaxHours
    );
    const valueValid = !(
      d.valueMin != null &&
      d.valueMax != null &&
      d.valueMin > d.valueMax
    );
    return {
      idle_min_hours:
        idleValid && d.idleMinHours != null ? String(d.idleMinHours) : undefined,
      idle_max_hours:
        idleValid && d.idleMaxHours != null ? String(d.idleMaxHours) : undefined,
      min_value:
        valueValid && d.valueMin != null ? String(d.valueMin) : undefined,
      max_value:
        valueValid && d.valueMax != null ? String(d.valueMax) : undefined,
      customer_type: d.customer === "all" ? undefined : d.customer,
    };
  }, [debounced]);

  return (
    <ResourceView<ShopifyCheckout>
      title="Carts"
      endpoint="/marketplace/SHOPIFY/checkouts"
      dataKey="checkouts"
      paginated
      pageSize={15}
      params={params}
      toolbar={
        <CartsToolbar
          filters={filters}
          set={set}
          onClear={() => setFilters(DEFAULT_FILTERS)}
        />
      }
      render={(carts) => <CartsView carts={carts} />}
    />
  );
}
