"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AVAILABLE_SCOPES } from "@/lib/shopify/constants";
import { useConnection } from "@/app/providers";
import Spinner from "@/components/spinner";
import { Icon } from "@/components/ui";

const inputClass =
  "h-11 w-full rounded-xl border border-black/10 bg-white px-3.5 text-sm text-black outline-none transition-colors placeholder:text-zinc-400 focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/15 dark:border-white/15 dark:bg-zinc-950 dark:text-zinc-50";

const primaryBtn =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60";

const fieldLabel = "text-xs font-medium text-zinc-600 dark:text-zinc-300";

const codeClass =
  "rounded bg-black/5 px-1 py-0.5 font-mono text-[11px] text-zinc-700 dark:bg-white/10 dark:text-zinc-200";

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
    client_id: "",
    client_secret: "",
  });
  const [payloadError, setPayloadError] = useState<string | null>(null);
  const [payloadConnecting, setPayloadConnecting] = useState(false);
  const [fixCreds, setFixCreds] = useState({ client_id: "", client_secret: "" });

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
      if (fields.client_id.trim()) body.client_id = fields.client_id.trim();
      if (fields.client_secret.trim())
        body.client_secret = fields.client_secret.trim();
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
          client_id: "",
          client_secret: "",
        });
        await reload();
      } else {
        setPayloadError(resBody.error ?? "Connect failed");
      }
    } finally {
      setPayloadConnecting(false);
    }
  };

  const refresh = async (creds?: { client_id: string; client_secret: string }) => {
    setBusy("refresh");
    setError(null);
    try {
      const res = await fetch("/marketplace/SHOPIFY/refresh", {
        method: "POST",
        ...(creds
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                client_id: creds.client_id.trim(),
                client_secret: creds.client_secret.trim(),
              }),
            }
          : {}),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Refresh failed");
      } else {
        hide();
        setFixCreds({ client_id: "", client_secret: "" });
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
      <header className="flex flex-col gap-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.15em] text-emerald-600 dark:text-emerald-400">
          Marketplace
        </span>
        <h1 className="text-3xl font-semibold tracking-tight text-black dark:text-zinc-50">
          Connection
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {!session
            ? "Sign in with Google to connect a Shopify store."
            : !token
              ? "Choose your scopes and connect a Shopify store."
              : "Manage your connected store, granted scopes, and token."}
        </p>
      </header>

      {authError === "email_not_allowed" && (
        <div className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/[0.07] px-4 py-3 text-sm text-red-600 dark:text-red-400">
          <span className="mt-0.5 shrink-0">
            <Icon path={<><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></>} size={16} />
          </span>
          <span>
            This Google account is not allowed. Ask an admin to add your email
            to <code className={codeClass}>ALLOWED_EMAILS</code>.
          </span>
        </div>
      )}

      {!session && (
        <div className="rounded-3xl border border-black/8 bg-white dark:border-white/12 dark:bg-zinc-950">
          <div className="flex flex-col gap-7 p-8 sm:p-10">
            <div className="flex flex-col gap-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/shopify.webp"
                alt="Shopify"
                className="h-14 w-14 object-contain"
              />
              <div className="flex max-w-lg flex-col gap-2.5">
                <h2 className="text-2xl font-semibold tracking-tight text-black sm:text-3xl dark:text-zinc-50">
                  Connect your Shopify store
                </h2>
                <p className="text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
                  Link a store to browse its products, customers, orders, and
                  carts in one place. Credentials are encrypted at rest and
                  never leave your vault.
                </p>
              </div>
              <a
                href="/api/auth/google"
                className="inline-flex h-11 w-fit items-center justify-center gap-2.5 rounded-full border border-black/10 bg-white px-6 text-sm font-medium text-zinc-800 shadow-sm transition-colors hover:bg-zinc-50 dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1Z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
                  <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z" />
                </svg>
                Continue with Google
              </a>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-black/6 pt-6 sm:grid-cols-3 dark:border-white/8">
              {[
                {
                  title: "Encrypted vault",
                  desc: "Tokens stored with AES-256-GCM",
                  path: <><rect width="18" height="11" x="3" y="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>,
                },
                {
                  title: "Read-only by default",
                  desc: "Least-privilege scopes preselected",
                  path: <><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" /></>,
                },
                {
                  title: "Two ways to connect",
                  desc: "Full OAuth or paste a token",
                  path: <><line x1="6" x2="6" y1="3" y2="15" /><circle cx="18" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M18 9a9 9 0 0 1-9 9" /></>,
                },
              ].map((f) => (
                <div
                  key={f.title}
                  className="flex flex-col gap-1.5 rounded-2xl border border-black/6 bg-zinc-50/70 p-4 dark:border-white/8 dark:bg-white/[0.03]"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                    <Icon path={f.path} size={16} />
                  </span>
                  <span className="mt-1 text-sm font-medium text-black dark:text-zinc-50">
                    {f.title}
                  </span>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {f.desc}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {session && !token && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex flex-col gap-5 rounded-2xl border border-black/8 bg-white p-6 dark:border-white/12 dark:bg-zinc-950">
            <div className="flex flex-col gap-1">
              <h2 className="text-base font-semibold text-black dark:text-zinc-50">
                Connect a store
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Choose how you want to link your Shopify store.
              </p>
            </div>

            <div className="flex gap-1 rounded-full bg-black/[0.04] p-1 dark:bg-white/[0.06]">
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
                  className={`h-9 flex-1 rounded-full text-sm font-medium transition-colors ${
                    mode === t.key
                      ? "bg-white text-black shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                      : "text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {mode === "oauth" && (
              <>
                <label className="flex flex-col gap-1.5">
                  <span className={fieldLabel}>Shop URL</span>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400">
                      <Icon path={<><circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></>} size={16} />
                    </span>
                    <input
                      type="text"
                      value={shop}
                      onChange={(e) => setShop(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && connect()}
                      placeholder="my-store.myshopify.com"
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                </label>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className={fieldLabel}>Scopes</span>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { label: "Read-only", value: DEFAULT_SELECTED },
                          { label: "All", value: AVAILABLE_SCOPES.map((s) => s.value) },
                          { label: "None", value: [] as string[] },
                        ] as const
                      ).map((q) => (
                        <button
                          key={q.label}
                          type="button"
                          onClick={() => setSelected([...q.value])}
                          className="rounded-full px-2 py-0.5 text-[11px] font-medium text-zinc-500 transition-colors hover:bg-black/5 hover:text-zinc-700 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-zinc-200"
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setScopeOpen((o) => !o)}
                      className={`${inputClass} flex items-center justify-between text-left`}
                    >
                      <span
                        className={
                          selected.length === 0
                            ? "text-zinc-400"
                            : "text-black dark:text-zinc-50"
                        }
                      >
                        {scopeSummary}
                      </span>
                      <span
                        className={`text-zinc-400 transition-transform ${scopeOpen ? "rotate-180" : ""}`}
                      >
                        <Icon path={<path d="m6 9 6 6 6-6" />} size={16} />
                      </span>
                    </button>
                    {scopeOpen && (
                      <div className="absolute z-30 mt-1.5 max-h-72 w-full overflow-y-auto rounded-xl border border-black/10 bg-white p-1.5 shadow-xl dark:border-white/15 dark:bg-zinc-900">
                        {AVAILABLE_SCOPES.map((s) => {
                          const on = selected.includes(s.value);
                          return (
                            <label
                              key={s.value}
                              className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                            >
                              <input
                                type="checkbox"
                                checked={on}
                                onChange={() => toggleScope(s.value)}
                                className="h-4 w-4 accent-emerald-500"
                              />
                              <span className="text-zinc-800 dark:text-zinc-200">
                                {s.label}
                              </span>
                              <code className={`ml-auto ${codeClass}`}>
                                {s.value}
                              </code>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  onClick={connect}
                  disabled={connecting}
                  className={primaryBtn}
                >
                  {connecting && <Spinner className="h-4 w-4" />}
                  {connecting ? "Connecting…" : "Connect with Shopify"}
                </button>
              </>
            )}

            {mode === "payload" && (
              <>
                <div className="flex gap-1 rounded-full bg-black/[0.04] p-1 dark:bg-white/[0.06]">
                  {(
                    [
                      { key: "json", label: "Paste JSON" },
                      { key: "fields", label: "Enter manually" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setPayloadInput(t.key)}
                      className={`h-8 flex-1 rounded-full text-xs font-medium transition-colors ${
                        payloadInput === t.key
                          ? "bg-white text-black shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                          : "text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-start gap-2 rounded-xl bg-emerald-500/[0.06] px-3 py-2.5 text-xs leading-relaxed text-zinc-600 ring-1 ring-inset ring-emerald-500/15 dark:text-zinc-300">
                  <span className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400">
                    <Icon path={<><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></>} size={14} />
                  </span>
                  <span>
                    Only <code className={codeClass}>shop</code> and{" "}
                    <code className={codeClass}>access_token</code> are required.
                    Custom/dev apps don&apos;t issue a refresh token or expiry —
                    leave those blank. Add{" "}
                    <code className={codeClass}>client_id</code>/
                    <code className={codeClass}>client_secret</code> only if the
                    token was issued by a different app and you want us to refresh
                    it for you.
                  </span>
                </div>

                {payloadInput === "json" ? (
                  <label className="flex flex-col gap-1.5">
                    <span className={fieldLabel}>Token payload (JSON)</span>
                    <textarea
                      value={payloadText}
                      onChange={(e) => setPayloadText(e.target.value)}
                      rows={9}
                      spellCheck={false}
                      placeholder={`{\n  "shop": "my-store.myshopify.com",\n  "access_token": "shpat_...",\n  "expires_at": 1783944869,\n  "refresh_token": "shprt_...",\n  "refresh_token_expires_at": 1791717269\n}`}
                      className="rounded-xl border border-black/10 bg-white px-3.5 py-2.5 font-mono text-xs text-black outline-none transition-colors placeholder:text-zinc-400 focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/15 dark:border-white/15 dark:bg-zinc-950 dark:text-zinc-50"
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
                        { key: "client_id", label: "App client ID (only to refresh a different app's token)", ph: "a1b2c3…", required: false },
                        { key: "client_secret", label: "App client secret (only to refresh a different app's token)", ph: "shpss_…", required: false },
                      ] as const
                    ).map((f) => (
                      <label key={f.key} className="flex flex-col gap-1.5">
                        <span className={fieldLabel}>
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
                          className={inputClass}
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
                  className={primaryBtn}
                >
                  {payloadConnecting && <Spinner className="h-4 w-4" />}
                  {payloadConnecting ? "Connecting…" : "Connect with tokens"}
                </button>
              </>
            )}
          </div>
          <ConnectGuide mode={mode} onModeChange={setMode} />
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {session && token && (
        <>
          {(() => {
            const needsAction = token.status === "needs_action";
            return (
              <div
                className={`flex items-center justify-between gap-4 rounded-2xl border p-6 ${
                  needsAction
                    ? "border-amber-500/40 bg-amber-500/5"
                    : "border-emerald-500/30 bg-emerald-500/5"
                }`}
              >
                <div className="flex items-center gap-4">
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white ${
                      needsAction ? "bg-amber-500" : "bg-emerald-500"
                    }`}
                  >
                    <Icon path={<><path d="M3 3h18v4H3zM4 7v13a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V7M9 12h6" /></>} size={22} />
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span
                      className={`flex items-center gap-1.5 text-xs font-medium ${
                        needsAction
                          ? "text-amber-700 dark:text-amber-400"
                          : "text-emerald-700 dark:text-emerald-400"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          needsAction ? "bg-amber-500" : "bg-emerald-500"
                        }`}
                      />
                      {needsAction ? "Needs attention" : "Connected"}
                      {token.source && (
                        <span className="ml-1 rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-medium text-zinc-500 dark:bg-white/10 dark:text-zinc-400">
                          {token.source === "oauth"
                            ? "via OAuth"
                            : "via provided token"}
                        </span>
                      )}
                    </span>
                    <span className="text-xl font-semibold tracking-tight text-black dark:text-zinc-50">
                      {token.shop}
                    </span>
                  </div>
                </div>
                <button
                  onClick={disconnect}
                  disabled={busy !== null}
                  className="h-9 shrink-0 rounded-full border border-red-500/40 px-4 text-sm font-medium text-red-600 transition-colors hover:bg-red-500/10 disabled:opacity-50 dark:text-red-400"
                >
                  {busy === "disconnect" ? "Disconnecting…" : "Disconnect"}
                </button>
              </div>
            );
          })()}

          {token.status === "needs_action" && (
            <div className="flex flex-col gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/[0.07] p-5">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400">
                  <Icon path={<><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" /><path d="M12 9v4M12 17h.01" /></>} size={18} />
                </span>
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                    This connection can&apos;t be refreshed automatically
                  </span>
                  <span className="text-xs leading-relaxed text-amber-700/90 dark:text-amber-200/80">
                    {token.reason ??
                      "The stored token is no longer valid and we can't refresh it with the app credentials we have."}
                  </span>
                </div>
              </div>

              {token.refreshable ? (
                <button
                  onClick={() => refresh()}
                  disabled={busy !== null}
                  className={primaryBtn}
                >
                  {busy === "refresh" && <Spinner className="h-4 w-4" />}
                  {busy === "refresh" ? "Refreshing…" : "Retry refresh"}
                </button>
              ) : (
                token.has_refresh_token ? (
                  <div className="flex flex-col gap-2.5 rounded-xl border border-black/8 bg-white/60 p-4 dark:border-white/12 dark:bg-zinc-950/60">
                    <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      Provide the issuing app&apos;s API credentials to refresh:
                    </span>
                    <input
                      type="text"
                      value={fixCreds.client_id}
                      onChange={(e) =>
                        setFixCreds((p) => ({ ...p, client_id: e.target.value }))
                      }
                      placeholder="client_id"
                      className={`${inputClass} h-10`}
                    />
                    <input
                      type="password"
                      value={fixCreds.client_secret}
                      onChange={(e) =>
                        setFixCreds((p) => ({ ...p, client_secret: e.target.value }))
                      }
                      placeholder="client_secret"
                      className={`${inputClass} h-10`}
                    />
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => refresh(fixCreds)}
                        disabled={
                          busy !== null ||
                          !fixCreds.client_id.trim() ||
                          !fixCreds.client_secret.trim()
                        }
                        className={primaryBtn}
                      >
                        {busy === "refresh" && <Spinner className="h-4 w-4" />}
                        {busy === "refresh" ? "Refreshing…" : "Refresh with these credentials"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <span className="text-xs text-amber-700/90 dark:text-amber-200/80">
                    Reconnect the store to continue, or disconnect above.
                  </span>
                )
              )}
            </div>
          )}

          <div className="flex flex-col gap-3 rounded-2xl border border-black/8 bg-white p-6 dark:border-white/12 dark:bg-zinc-950">
            <div className="flex items-center gap-2">
              <span className="text-zinc-400">
                <Icon path={<><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /></>} size={16} />
              </span>
              <h2 className="text-sm font-semibold text-black dark:text-zinc-50">
                Granted scopes
              </h2>
              {token.scopes && token.scopes.length > 0 && (
                <span className="rounded-full bg-black/5 px-2 py-0.5 text-xs font-medium tabular-nums text-zinc-500 dark:bg-white/10 dark:text-zinc-400">
                  {token.scopes.length}
                </span>
              )}
            </div>
            {token.scopes && token.scopes.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {token.scopes.map((handle) => {
                  const known = AVAILABLE_SCOPES.find((s) => s.value === handle);
                  return (
                    <span
                      key={handle}
                      title={known?.label ?? handle}
                      className="inline-flex items-center rounded-full bg-emerald-500/10 px-2.5 py-1 font-mono text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-500/25 dark:text-emerald-400"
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

          <div className="flex flex-col gap-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Browse data
            </span>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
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
                  className="group flex items-center justify-between gap-2 rounded-xl border border-black/8 bg-white px-4 py-3 text-sm font-medium text-zinc-700 transition-colors hover:border-emerald-500/40 hover:text-emerald-700 dark:border-white/12 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:text-emerald-400"
                >
                  {l.label}
                  <span className="text-zinc-300 transition-all group-hover:translate-x-0.5 group-hover:text-emerald-600 dark:text-zinc-600 dark:group-hover:text-emerald-400">
                    <Icon path={<path d="m9 18 6-6-6-6" />} size={15} />
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-4 rounded-2xl border border-black/8 bg-white p-6 dark:border-white/12 dark:bg-zinc-950">
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setTokenOpen((o) => !o)}
                aria-expanded={tokenOpen}
                className="flex items-center gap-2.5 text-base font-semibold text-black dark:text-zinc-50"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                  <Icon path={<><rect width="18" height="11" x="3" y="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>} size={15} />
                </span>
                Token vault
                <span
                  className={`text-zinc-400 transition-transform ${tokenOpen ? "rotate-90" : ""}`}
                >
                  <Icon path={<path d="m9 18 6-6-6-6" />} size={15} />
                </span>
              </button>
              <button
                onClick={() => refresh()}
                disabled={busy !== null}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/12 px-4 text-sm font-medium transition-colors hover:bg-black/4 disabled:opacity-50 dark:border-white/18 dark:hover:bg-white/6"
              >
                <span className={busy === "refresh" ? "animate-spin" : ""}>
                  <Icon path={<><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M3 21v-5h5" /></>} size={14} />
                </span>
                {busy === "refresh" ? "Refreshing…" : "Refresh"}
              </button>
            </div>

            {tokenOpen && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    { label: "Access token expires", value: formatEpoch(token.expires_at) },
                    { label: "Refresh token expires", value: formatEpoch(token.refresh_token_expires_at) },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex flex-col gap-0.5 rounded-xl border border-black/6 bg-zinc-50/70 px-4 py-3 dark:border-white/8 dark:bg-white/[0.03]"
                    >
                      <span className="text-[11px] uppercase tracking-wide text-zinc-400">
                        {row.label}
                      </span>
                      <span className="text-sm font-medium tabular-nums text-black dark:text-zinc-50">
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>

                {revealed ? (
                  <div className="flex flex-col gap-2">
                    <div className="relative">
                      <pre className="overflow-x-auto rounded-xl border border-black/8 bg-zinc-950 p-4 font-mono text-xs text-zinc-100 dark:border-white/10">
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
                  <div className="flex flex-col gap-3 rounded-xl border border-black/8 bg-zinc-50 p-4 dark:border-white/12 dark:bg-zinc-900/40">
                    <div className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
                      <span className="text-zinc-400">
                        <Icon path={<><rect width="18" height="11" x="3" y="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>} size={15} />
                      </span>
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
                        className={`${inputClass} h-10 flex-1`}
                      />
                      <button
                        onClick={reveal}
                        disabled={revealing || !password}
                        className="h-10 shrink-0 rounded-full bg-emerald-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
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

type GuideStep = { title: string; desc?: string };

const GUIDE: Record<
  "oauth" | "payload",
  { label: string; tagline: string; steps: GuideStep[] }
> = {
  oauth: {
    label: "OAuth",
    tagline: "Approve access inside Shopify — recommended.",
    steps: [
      { title: "Enter your shop URL", desc: "e.g. my-store.myshopify.com" },
      { title: "Choose scopes", desc: "Read scopes are preselected" },
      { title: "Approve in Shopify", desc: "You're sent to the consent screen" },
      { title: "Store connected", desc: "Redirected back, ready to browse" },
    ],
  },
  payload: {
    label: "Tokens",
    tagline: "Paste an existing access token from a custom or dev app.",
    steps: [
      { title: "Copy your access token", desc: "Admin API token from your app" },
      { title: "Enter credentials", desc: "Paste JSON, or shop + access_token" },
      { title: "Connect", desc: 'Click "Connect with tokens"' },
    ],
  },
};

function ConnectGuide({
  mode,
  onModeChange,
}: {
  mode: "oauth" | "payload";
  onModeChange: (mode: "oauth" | "payload") => void;
}) {
  const guide = GUIDE[mode];

  return (
    <aside className="flex h-fit flex-col gap-5 rounded-2xl border border-black/8 bg-white p-5 lg:sticky lg:top-8 dark:border-white/12 dark:bg-zinc-950">
      <div className="flex flex-col gap-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
          Setup guide
        </span>
        <span className="text-sm text-zinc-500 dark:text-zinc-400">
          {guide.tagline}
        </span>
      </div>

      <div className="flex gap-1 rounded-full bg-black/[0.04] p-1 dark:bg-white/[0.06]">
        {(["oauth", "payload"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => onModeChange(m)}
            className={`h-7 flex-1 rounded-full text-xs font-medium transition-colors ${
              mode === m
                ? "bg-white text-black shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                : "text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
            }`}
          >
            {GUIDE[m].label}
          </button>
        ))}
      </div>

      <ol className="flex flex-col">
        {guide.steps.map((step, i) => {
          const last = i === guide.steps.length - 1;
          return (
            <li key={i} className="relative flex gap-3 pb-5 last:pb-0">
              {!last && (
                <span className="absolute left-3 top-7 bottom-1 w-px -translate-x-1/2 bg-emerald-500/25" />
              )}
              <span className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-[11px] font-semibold text-white">
                {i + 1}
              </span>
              <div className="flex flex-col gap-0.5 pt-0.5">
                <span className="text-sm font-medium text-black dark:text-zinc-50">
                  {step.title}
                </span>
                {step.desc && (
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {step.desc}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
