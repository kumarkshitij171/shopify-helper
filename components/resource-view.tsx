"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useConnection } from "@/app/providers";
import Spinner from "@/components/spinner";

export default function ResourceView<T>({
  title,
  endpoint,
  dataKey,
  render,
  paginated = false,
  pageSize = 20,
  params,
  toolbar,
}: {
  title: string;
  endpoint: string;
  dataKey: string;
  render: (items: T[]) => ReactNode;
  paginated?: boolean;
  pageSize?: number;
  params?: Record<string, string | undefined>;
  toolbar?: ReactNode;
}) {
  const { session, token, loading: authLoading } = useConnection();
  const [items, setItems] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [nextPageInfo, setNextPageInfo] = useState<string | null>(null);
  const [prevPageInfo, setPrevPageInfo] = useState<string | null>(null);
  const [pageNum, setPageNum] = useState(1);

  // Only the defined entries matter; serializing gives a stable dep that
  // changes (and so refetches from page 1) whenever a filter changes.
  const paramsKey = JSON.stringify(
    Object.fromEntries(
      Object.entries(params ?? {}).filter(([, v]) => v != null && v !== ""),
    ),
  );

  const load = useCallback(
    async (pageInfo: string | null) => {
      setLoading(true);
      setError(null);
      if (!pageInfo) setPageNum(1);
      try {
        const sp = new URLSearchParams();
        if (paginated) {
          sp.set("limit", String(pageSize));
          if (pageInfo) sp.set("page_info", pageInfo);
        }
        for (const [k, v] of Object.entries(
          JSON.parse(paramsKey) as Record<string, string>,
        )) {
          sp.set(k, v);
        }
        const qs = sp.toString();
        const res = await fetch(qs ? `${endpoint}?${qs}` : endpoint);
        const body = await res.json().catch(() => ({}));
        if (res.ok) {
          setItems((body[dataKey] ?? []) as T[]);
          setNextPageInfo(body.nextPageInfo ?? null);
          setPrevPageInfo(body.prevPageInfo ?? null);
        } else {
          setError(body.error ?? "Failed to load");
        }
      } finally {
        setLoading(false);
      }
    },
    [endpoint, dataKey, paginated, pageSize, paramsKey],
  );

  useEffect(() => {
    if (!session || !token) return;
    const t = setTimeout(() => void load(null), 0);
    return () => clearTimeout(t);
  }, [session, token, load]);

  const reload = () => {
    setPageNum(1);
    void load(null);
  };
  const goNext = () => {
    if (!nextPageInfo) return;
    setPageNum((n) => n + 1);
    void load(nextPageInfo);
  };
  const goPrev = () => {
    if (!prevPageInfo) return;
    setPageNum((n) => Math.max(1, n - 1));
    void load(prevPageInfo);
  };

  if (authLoading) {
    return <Spinner label="Loading…" className="py-16" />;
  }

  if (!session) {
    return (
      <Prompt
        title="Sign in to continue"
        message="You need to sign in and connect a Shopify store before this data is available."
        href="/"
        cta="Go to Connection"
        steps={[
          "Open the Connection page.",
          "Sign in with Google using an allowed email address.",
          "Connect a Shopify store via OAuth, or paste an existing access token.",
          `Come back here to browse ${title.toLowerCase()}.`,
        ]}
      />
    );
  }

  if (!token) {
    return (
      <Prompt
        title="Connect a Shopify store"
        message="You're signed in, but no store is connected yet."
        href="/"
        cta="Connect a store"
        steps={[
          "Open the Connection page.",
          'Choose "Connect with Shopify", enter your shop URL (e.g. my-store.myshopify.com) and pick scopes, then approve access.',
          'Or choose "Provide tokens" to paste an existing access token from a custom/dev app.',
          `Once connected, ${title.toLowerCase()} will load automatically.`,
        ]}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="sticky top-0 z-20 -mx-4 -mt-6 border-b border-black/8 bg-zinc-50/80 px-4 py-4 backdrop-blur-md sm:-mx-6 sm:-mt-8 sm:px-6 dark:border-white/10 dark:bg-black/80">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <h1 className="truncate text-xl font-semibold tracking-tight text-black sm:text-2xl dark:text-zinc-50">
                {title}
              </h1>
              {items && (
                <span className="shrink-0 rounded-full bg-black/5 px-2 py-0.5 text-xs font-medium tabular-nums text-zinc-500 dark:bg-white/10 dark:text-zinc-400">
                  {items.length}
                </span>
              )}
            </div>
            <span className="inline-flex w-fit max-w-full items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/5 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
              <span className="truncate">{token.shop}</span>
            </span>
          </div>
          <button
            onClick={reload}
            disabled={loading}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-black/12 px-3 text-sm font-medium transition-colors hover:bg-black/4 disabled:opacity-50 sm:px-4 dark:border-white/18 dark:hover:bg-white/6"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={loading ? "animate-spin" : ""}
            >
              <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
              <path d="M21 3v5h-5" />
              <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
              <path d="M3 21v-5h5" />
            </svg>
            <span className="hidden sm:inline">
              {loading ? "Loading…" : "Reload"}
            </span>
          </button>
        </div>
      </header>

      {toolbar}

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {items === null && !error && (
        <Spinner label="Loading data…" className="py-16" />
      )}

      {items && items.length === 0 && !error && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Nothing to show yet.
        </p>
      )}

      {items && items.length > 0 && render(items)}

      {paginated && items && (nextPageInfo || prevPageInfo || pageNum > 1) && (
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-black/8 pt-4 dark:border-white/10">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Page <span className="tabular-nums">{pageNum}</span>
            {items.length > 0 && (
              <>
                {" · "}
                <span className="tabular-nums">{items.length}</span> shown
              </>
            )}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={goPrev}
              disabled={!prevPageInfo || loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/12 px-3 text-sm font-medium transition-colors hover:bg-black/4 disabled:opacity-40 dark:border-white/18 dark:hover:bg-white/6"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m15 18-6-6 6-6" />
              </svg>
              Prev
            </button>
            <button
              onClick={goNext}
              disabled={!nextPageInfo || loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/12 px-3 text-sm font-medium transition-colors hover:bg-black/4 disabled:opacity-40 dark:border-white/18 dark:hover:bg-white/6"
            >
              Next
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Prompt({
  title,
  message,
  href,
  cta,
  steps,
}: {
  title?: string;
  message: string;
  href: string;
  cta: string;
  steps?: string[];
}) {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-5 rounded-xl border border-black/8 dark:border-white/15 bg-white dark:bg-black p-6">
      <div className="flex flex-col gap-1.5">
        {title && (
          <h2 className="text-lg font-semibold text-black dark:text-zinc-50">
            {title}
          </h2>
        )}
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{message}</p>
      </div>

      {steps && steps.length > 0 && (
        <ol className="flex flex-col gap-3">
          {steps.map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/12 text-xs font-semibold text-emerald-700 dark:text-emerald-400 ring-1 ring-inset ring-emerald-500/30">
                {i + 1}
              </span>
              <span className="pt-0.5 text-sm text-zinc-700 dark:text-zinc-300">
                {step}
              </span>
            </li>
          ))}
        </ol>
      )}

      <Link
        href={href}
        className="h-10 inline-flex w-fit items-center justify-center rounded-full bg-foreground px-5 text-sm font-medium text-background hover:bg-[#383838] dark:hover:bg-[#ccc]"
      >
        {cta}
      </Link>
    </div>
  );
}
