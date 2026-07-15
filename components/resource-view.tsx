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
}: {
  title: string;
  endpoint: string;
  dataKey: string;
  render: (items: T[]) => ReactNode;
}) {
  const { session, token, loading: authLoading } = useConnection();
  const [items, setItems] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(endpoint);
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        setItems((body[dataKey] ?? []) as T[]);
      } else {
        setError(body.error ?? "Failed to load");
      }
    } finally {
      setLoading(false);
    }
  }, [endpoint, dataKey]);

  useEffect(() => {
    if (!session || !token) return;
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [session, token, load]);

  if (authLoading) {
    return <Spinner label="Loading…" className="py-16" />;
  }

  if (!session) {
    return (
      <Prompt
        message="Sign in with Google to view this data."
        href="/"
        cta="Go to Connection"
      />
    );
  }

  if (!token) {
    return (
      <Prompt
        message="Connect a Shopify store to view this data."
        href="/"
        cta="Connect a store"
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-black dark:text-zinc-50">
            {title}
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {token.shop}
          </p>
        </div>
        <button
          onClick={() => load()}
          disabled={loading}
          className="h-9 rounded-full border border-black/12 dark:border-white/18 px-4 text-sm font-medium transition-colors hover:bg-black/4 dark:hover:bg-white/6 disabled:opacity-50"
        >
          {loading ? "Loading…" : "Reload"}
        </button>
      </div>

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
    </div>
  );
}

function Prompt({
  message,
  href,
  cta,
}: {
  message: string;
  href: string;
  cta: string;
}) {
  return (
    <div className="rounded-xl border border-black/8 dark:border-white/15 p-6 flex flex-col gap-4 bg-white dark:bg-black">
      <p className="text-sm text-zinc-600 dark:text-zinc-400">{message}</p>
      <Link
        href={href}
        className="h-10 inline-flex w-fit items-center justify-center rounded-full bg-foreground px-5 text-sm font-medium text-background hover:bg-[#383838] dark:hover:bg-[#ccc]"
      >
        {cta}
      </Link>
    </div>
  );
}
