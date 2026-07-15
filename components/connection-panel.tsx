"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AVAILABLE_SCOPES } from "@/lib/shopify/constants";
import { useConnection } from "@/app/providers";
import Spinner from "@/components/spinner";

type RevealedPayload = {
  shop: string;
  access_token: string;
  expires_at?: number;
  refresh_token?: string;
  refresh_token_expires_at?: number;
};

function formatEpoch(seconds?: number): string {
  if (!seconds) return "—";
  return new Date(seconds * 1000).toLocaleString();
}

const DEFAULT_SELECTED = AVAILABLE_SCOPES.filter((s) =>
  s.value.startsWith("read_"),
).map((s) => s.value);

export default function ConnectionPanel({ authError }: { authError?: string }) {
  const { session, token, loading, reload } = useConnection();
  const [shop, setShop] = useState("");
  const [selected, setSelected] = useState<string[]>(DEFAULT_SELECTED);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [tokenOpen, setTokenOpen] = useState(true);
  const [password, setPassword] = useState("");
  const [revealed, setRevealed] = useState<RevealedPayload | null>(null);
  const [revealError, setRevealError] = useState<string | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | "refresh" | "disconnect">(null);
  const [connecting, setConnecting] = useState(false);
  const [mode, setMode] = useState<"oauth" | "payload">("oauth");
  const [payloadInput, setPayloadInput] = useState<"json" | "fields">("json");
  const [payloadText, setPayloadText] = useState("");
  const [fields, setFields] = useState({
    shop: "",
    access_token: "",
    expires_at: "",
    refresh_token: "",
    refresh_token_expires_at: "",
  });
  const [payloadError, setPayloadError] = useState<string | null>(null);
  const [payloadConnecting, setPayloadConnecting] = useState(false);

  const reveal = async () => {
    setRevealing(true);
    setRevealError(null);
    try {
      const res = await fetch("/marketplace/SHOPIFY/reveal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        setRevealed(body as RevealedPayload);
        setPassword("");
      } else {
        setRevealError(body.error ?? "Reveal failed");
      }
    } finally {
      setRevealing(false);
    }
  };

  const hide = () => {
    setRevealed(null);
    setRevealError(null);
    setCopied(false);
  };

  const copyPayload = async () => {
    if (!revealed) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(revealed, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setRevealError("Could not copy to clipboard");
    }
  };

  const scopeSummary = useMemo(() => {
    if (selected.length === 0) return "No scopes selected";
    if (selected.length === AVAILABLE_SCOPES.length) return "All scopes";
    return `${selected.length} scope${selected.length > 1 ? "s" : ""} selected`;
  }, [selected]);

  const toggleScope = (value: string) => {
    setSelected((prev) =>
      prev.includes(value) ? prev.filter((s) => s !== value) : [...prev, value],
    );
  };

  const connect = () => {
    setError(null);
    const trimmed = shop.trim();
    if (!trimmed) {
      setError("Enter a shop URL, e.g. my-store.myshopify.com");
      return;
    }
    if (selected.length === 0) {
      setError("Select at least one scope");
      return;
    }
    setConnecting(true);
    const scopes = encodeURIComponent(selected.join(","));
    window.location.href = `/marketplace/SHOPIFY/auth?shop=${encodeURIComponent(
      trimmed,
    )}&scopes=${scopes}`;
  };

  const connectWithPayload = async () => {
    setPayloadError(null);
    let body: Record<string, unknown>;

    if (payloadInput === "json") {
      try {
        body = JSON.parse(payloadText);
      } catch {
        setPayloadError("Payload is not valid JSON");
        return;
      }
    } else {
      if (!fields.shop.trim() || !fields.access_token.trim()) {
        setPayloadError("Shop and access_token are required");
        return;
      }
      body = {
        shop: fields.shop.trim(),
        access_token: fields.access_token.trim(),
      };
      if (fields.expires_at.trim()) body.expires_at = Number(fields.expires_at);
      if (fields.refresh_token.trim())
        body.refresh_token = fields.refresh_token.trim();
      if (fields.refresh_token_expires_at.trim())
        body.refresh_token_expires_at = Number(fields.refresh_token_expires_at);
    }

    setPayloadConnecting(true);
    try {
      const res = await fetch("/marketplace/SHOPIFY/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const resBody = await res.json().catch(() => ({}));
      if (res.ok) {
        setPayloadText("");
        setFields({
          shop: "",
          access_token: "",
          expires_at: "",
          refresh_token: "",
          refresh_token_expires_at: "",
        });
        await reload();
      } else {
        setPayloadError(resBody.error ?? "Connect failed");
      }
    } finally {
      setPayloadConnecting(false);
    }
  };

  const refresh = async () => {
    setBusy("refresh");
    setError(null);
    try {
      const res = await fetch("/marketplace/SHOPIFY/refresh", { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Refresh failed");
      } else {
        hide();
        await reload();
      }
    } finally {
      setBusy(null);
    }
  };

  const disconnect = async () => {
    setBusy("disconnect");
    setError(null);
    try {
      await fetch("/marketplace/SHOPIFY/disconnect", { method: "POST" });
      hide();
      await reload();
    } finally {
      setBusy(null);
    }
  };

  if (loading) {
    return <Spinner label="Loading…" className="py-16" />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-black dark:text-zinc-50">
          Connection
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Sign in with Google, choose scopes, and connect a Shopify store.
        </p>
      </div>

      {authError === "email_not_allowed" && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
          This Google account is not allowed. Ask an admin to add your email to
          ALLOWED_EMAILS.
        </div>
      )}

      {!session && (
        <div className="rounded-xl border border-black/8 dark:border-white/15 p-6 flex flex-col gap-4 bg-white dark:bg-black">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Sign in to connect a Shopify store.
          </p>
          <a
            href="/api/auth/google"
            className="h-11 inline-flex items-center justify-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc]"
          >
            Sign in with Google
          </a>
        </div>
      )}

      {session && !token && (
        <div className="rounded-xl border border-black/8 dark:border-white/15 p-6 flex flex-col gap-4 bg-white dark:bg-black">
          <div className="flex gap-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 p-1">
            {(
              [
                { key: "oauth", label: "Connect with Shopify" },
                { key: "payload", label: "Provide tokens" },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setMode(t.key)}
                className={`flex-1 h-9 rounded-md text-sm font-medium transition-colors ${
                  mode === t.key
                    ? "bg-white dark:bg-black text-black dark:text-zinc-50 shadow-sm"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {mode === "oauth" && (
            <>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Shop URL
                </span>
            <input
              type="text"
              value={shop}
              onChange={(e) => setShop(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && connect()}
              placeholder="my-store.myshopify.com"
              className="h-11 rounded-lg border border-black/12 dark:border-white/18 bg-transparent px-3 text-sm outline-none focus:border-zinc-500 dark:focus:border-zinc-400"
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Scopes
            </span>
            <div className="relative">
              <button
                type="button"
                onClick={() => setScopeOpen((o) => !o)}
                className="h-11 w-full rounded-lg border border-black/12 dark:border-white/18 bg-transparent px-3 text-sm text-left flex items-center justify-between"
              >
                <span>{scopeSummary}</span>
                <span className="text-zinc-400">{scopeOpen ? "▲" : "▼"}</span>
              </button>
              {scopeOpen && (
                <div className="absolute z-20 mt-1 w-full rounded-lg border border-black/12 dark:border-white/18 bg-white dark:bg-zinc-950 shadow-lg max-h-72 overflow-y-auto p-1">
                  {AVAILABLE_SCOPES.map((s) => (
                    <label
                      key={s.value}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-md text-sm cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-900"
                    >
                      <input
                        type="checkbox"
                        checked={selected.includes(s.value)}
                        onChange={() => toggleScope(s.value)}
                      />
                      <span className="text-zinc-800 dark:text-zinc-200">
                        {s.label}
                      </span>
                      <code className="ml-auto text-xs text-zinc-400">
                        {s.value}
                      </code>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>

          <button
            onClick={connect}
            disabled={connecting}
            className="h-11 rounded-full bg-foreground px-5 text-sm font-medium text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc] disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {connecting && (
              <svg
                className="animate-spin"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeOpacity="0.3"
                  strokeWidth="4"
                />
                <path
                  d="M12 2a10 10 0 0 1 10 10"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            )}
                {connecting ? "Connecting…" : "Connect"}
              </button>
            </>
          )}

          {mode === "payload" && (
            <>
              <div className="flex gap-4 text-sm">
                {(
                  [
                    { key: "json", label: "Paste JSON" },
                    { key: "fields", label: "Enter manually" },
                  ] as const
                ).map((t) => (
                  <label
                    key={t.key}
                    className="flex items-center gap-1.5 cursor-pointer text-zinc-700 dark:text-zinc-300"
                  >
                    <input
                      type="radio"
                      name="payloadInput"
                      checked={payloadInput === t.key}
                      onChange={() => setPayloadInput(t.key)}
                    />
                    {t.label}
                  </label>
                ))}
              </div>

              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Only <code>shop</code> and <code>access_token</code> are required.
                Custom/dev apps don&apos;t issue a refresh token or expiry — leave
                those blank.
              </p>

              {payloadInput === "json" ? (
                <label className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Token payload (JSON)
                  </span>
                  <textarea
                    value={payloadText}
                    onChange={(e) => setPayloadText(e.target.value)}
                    rows={9}
                    spellCheck={false}
                    placeholder={`{\n  "shop": "my-store.myshopify.com",\n  "access_token": "shpat_...",\n  "expires_at": 1783944869,\n  "refresh_token": "shprt_...",\n  "refresh_token_expires_at": 1791717269\n}`}
                    className="rounded-lg border border-black/12 dark:border-white/18 bg-transparent px-3 py-2 font-mono text-xs outline-none focus:border-zinc-500 dark:focus:border-zinc-400"
                  />
                </label>
              ) : (
                <div className="flex flex-col gap-3">
                  {(
                    [
                      { key: "shop", label: "Shop URL", ph: "my-store.myshopify.com", required: true },
                      { key: "access_token", label: "Access token", ph: "shpat_…", required: true },
                      { key: "expires_at", label: "Access token expires at (epoch seconds)", ph: "1783944869", required: false },
                      { key: "refresh_token", label: "Refresh token", ph: "shprt_…", required: false },
                      { key: "refresh_token_expires_at", label: "Refresh token expires at (epoch seconds)", ph: "1791717269", required: false },
                    ] as const
                  ).map((f) => (
                    <label key={f.key} className="flex flex-col gap-1.5">
                      <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                        {f.label}
                        {f.required && <span className="text-red-500"> *</span>}
                      </span>
                      <input
                        type="text"
                        value={fields[f.key]}
                        onChange={(e) =>
                          setFields((prev) => ({ ...prev, [f.key]: e.target.value }))
                        }
                        placeholder={f.ph}
                        className="h-11 rounded-lg border border-black/12 dark:border-white/18 bg-transparent px-3 text-sm outline-none focus:border-zinc-500 dark:focus:border-zinc-400"
                      />
                    </label>
                  ))}
                </div>
              )}

              {payloadError && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {payloadError}
                </p>
              )}

              <button
                onClick={connectWithPayload}
                disabled={payloadConnecting}
                className="h-11 rounded-full bg-foreground px-5 text-sm font-medium text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc] disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                {payloadConnecting && <Spinner className="h-4 w-4" />}
                {payloadConnecting ? "Connecting…" : "Connect with tokens"}
              </button>
            </>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {session && token && (
        <>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-6 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                Connected
              </p>
              <p className="text-lg font-semibold text-black dark:text-zinc-50">
                {token.shop}
              </p>
            </div>
            <button
              onClick={disconnect}
              disabled={busy !== null}
              className="h-9 rounded-full border border-red-500/40 text-red-600 dark:text-red-400 px-4 text-sm font-medium transition-colors hover:bg-red-500/10 disabled:opacity-50"
            >
              {busy === "disconnect" ? "Disconnecting…" : "Disconnect"}
            </button>
          </div>

          <div className="rounded-xl border border-black/8 dark:border-white/15 p-6 flex flex-col gap-3 bg-white dark:bg-black">
            <p className="text-sm font-semibold text-black dark:text-zinc-50">
              Granted scopes
            </p>
            {token.scopes && token.scopes.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {token.scopes.map((handle) => {
                  const known = AVAILABLE_SCOPES.find((s) => s.value === handle);
                  return (
                    <span
                      key={handle}
                      title={known?.label ?? handle}
                      className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/5 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400"
                    >
                      {handle}
                    </span>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                No scopes reported for this token.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            {[
              { href: "/products", label: "Products" },
              { href: "/customers", label: "Customers" },
              { href: "/orders", label: "Orders" },
              { href: "/draft-orders", label: "Draft Orders" },
              { href: "/carts", label: "Carts" },
            ].map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="rounded-lg border border-black/8 dark:border-white/15 px-4 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                View {l.label} →
              </Link>
            ))}
          </div>

          <div className="rounded-xl border border-black/8 dark:border-white/15 p-6 flex flex-col gap-4 bg-white dark:bg-black">
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setTokenOpen((o) => !o)}
                aria-expanded={tokenOpen}
                className="flex items-center gap-2 text-lg font-semibold text-black dark:text-zinc-50"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`text-zinc-400 transition-transform ${
                    tokenOpen ? "rotate-90" : ""
                  }`}
                >
                  <path d="m9 18 6-6-6-6" />
                </svg>
                Token payload
              </button>
              <button
                onClick={refresh}
                disabled={busy !== null}
                className="h-9 rounded-full border border-black/12 dark:border-white/18 px-4 text-sm font-medium transition-colors hover:bg-black/4 dark:hover:bg-white/6 disabled:opacity-50"
              >
                {busy === "refresh" ? "Refreshing…" : "Refresh token"}
              </button>
            </div>

            {tokenOpen && (
              <>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                  <dt>access_token expires</dt>
                  <dd>{formatEpoch(token.expires_at)}</dd>
                  <dt>refresh_token expires</dt>
                  <dd>{formatEpoch(token.refresh_token_expires_at)}</dd>
                </dl>

                {revealed ? (
                  <div className="flex flex-col gap-2">
                    <div className="relative">
                      <pre className="overflow-x-auto rounded-lg bg-zinc-100 dark:bg-zinc-900 p-4 text-xs text-zinc-800 dark:text-zinc-200">
                        {JSON.stringify(revealed, null, 2)}
                      </pre>
                      <button
                        onClick={copyPayload}
                        className="absolute right-2 top-2 inline-flex items-center gap-1.5 rounded-md border border-black/12 dark:border-white/18 bg-white dark:bg-black px-2.5 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                      >
                        {copied ? (
                          <>
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M20 6 9 17l-5-5" />
                            </svg>
                            Copied
                          </>
                        ) : (
                          <>
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <rect width="13" height="13" x="9" y="9" rx="2" ry="2" />
                              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                            </svg>
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                    <button
                      onClick={hide}
                      className="w-fit text-xs text-zinc-500 dark:text-zinc-400 underline"
                    >
                      Hide secrets
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 rounded-lg border border-black/8 dark:border-white/15 bg-zinc-50 dark:bg-zinc-900/40 p-4">
                    <div className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                      Enter the vault password to reveal the access &amp; refresh
                      tokens.
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && reveal()}
                        placeholder="Vault password"
                        className="h-10 flex-1 rounded-lg border border-black/12 dark:border-white/18 bg-transparent px-3 text-sm outline-none focus:border-zinc-500 dark:focus:border-zinc-400"
                      />
                      <button
                        onClick={reveal}
                        disabled={revealing || !password}
                        className="h-10 rounded-lg bg-foreground px-4 text-sm font-medium text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc] disabled:opacity-50"
                      >
                        {revealing ? "Revealing…" : "Reveal"}
                      </button>
                    </div>
                    {revealError && (
                      <p className="text-xs text-red-600 dark:text-red-400">
                        {revealError}
                      </p>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
