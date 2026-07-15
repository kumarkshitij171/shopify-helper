"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useConnection } from "@/app/providers";

const ICONS: Record<string, ReactNode> = {
  connection: (
    <path d="M12 2v6m0 0a4 4 0 0 1 4 4v2a4 4 0 0 1-8 0v-2a4 4 0 0 1 4-4Zm0 12v8" />
  ),
  products: (
    <>
      <path d="m7.5 4.27 9 5.15" />
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
    </>
  ),
  customers: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  orders: (
    <>
      <path d="M8 2v4M16 2v4" />
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path d="M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01" />
    </>
  ),
  carts: (
    <>
      <circle cx="8" cy="21" r="1" />
      <circle cx="19" cy="21" r="1" />
      <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
    </>
  ),
  draftOrders: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M10.5 13 8 15.5 10.5 18M13.5 13 16 15.5 13.5 18" />
    </>
  ),
};

const TABS = [
  { href: "/", label: "Connection", icon: "connection", needsConnection: false },
  { href: "/products", label: "Products", icon: "products", needsConnection: true },
  { href: "/customers", label: "Customers", icon: "customers", needsConnection: true },
  { href: "/orders", label: "Orders", icon: "orders", needsConnection: true },
  {
    href: "/draft-orders",
    label: "Draft Orders",
    icon: "draftOrders",
    needsConnection: true,
  },
  { href: "/carts", label: "Carts", icon: "carts", needsConnection: true },
];

function Icon({ name }: { name: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      {ICONS[name]}
    </svg>
  );
}

export default function Sidebar() {
  const { session, token } = useConnection();
  const pathname = usePathname();

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  };

  return (
    <aside className="sticky top-0 h-screen flex flex-col w-16 md:w-64 shrink-0 border-r border-black/8 dark:border-white/10 bg-white dark:bg-zinc-950">
      <div className="h-16 flex items-center gap-3 px-3 md:px-5 border-b border-black/8 dark:border-white/10">
        <div className="h-9 w-9 shrink-0 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white font-bold">
          S
        </div>
        <div className="hidden md:flex flex-col leading-tight">
          <span className="text-sm font-semibold text-black dark:text-zinc-50">
            Shopify Connector
          </span>
          <span className="text-xs text-zinc-400">Marketplace</span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-2 md:p-3 flex flex-col gap-1">
        <span className="hidden md:block px-3 pt-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
          Navigation
        </span>
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          const disabled = tab.needsConnection && !token;
          const base =
            "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors justify-center md:justify-start";
          if (disabled) {
            return (
              <span
                key={tab.href}
                title="Connect a Shopify store first"
                className={`${base} text-zinc-300 dark:text-zinc-700 cursor-not-allowed`}
              >
                <Icon name={tab.icon} />
                <span className="hidden md:inline">{tab.label}</span>
              </span>
            );
          }
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`${base} ${
                active
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-medium"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              }`}
            >
              <Icon name={tab.icon} />
              <span className="hidden md:inline">{tab.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-black/8 dark:border-white/10 p-2 md:p-3 flex flex-col gap-2">
        <div className="flex items-center gap-2 px-1 md:px-2">
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              token ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-600"
            }`}
          />
          <span className="hidden md:block text-xs text-zinc-500 dark:text-zinc-400 truncate">
            {token ? token.shop : "Not connected"}
          </span>
        </div>

        {session && (
          <div className="flex items-center gap-2 rounded-lg px-1 md:px-2 py-1">
            <div className="h-8 w-8 shrink-0 rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center text-xs font-semibold text-zinc-700 dark:text-zinc-200">
              {session.email.charAt(0).toUpperCase()}
            </div>
            <div className="hidden md:flex flex-1 min-w-0 flex-col">
              <span className="text-xs font-medium text-black dark:text-zinc-50 truncate">
                {session.email}
              </span>
              <button
                onClick={logout}
                className="text-left text-[11px] text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                Sign out
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
