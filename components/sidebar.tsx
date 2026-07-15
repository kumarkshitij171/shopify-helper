"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { useConnection } from "@/app/providers";
import { Avatar } from "@/components/ui";
import ThemeToggle from "@/components/theme-toggle";

function subscribeSidebar(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("sidebar-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("sidebar-change", callback);
  };
}

function getCollapsedSnapshot() {
  const stored = localStorage.getItem("sidebar");
  if (stored) return stored === "collapsed";
  return window.innerWidth < 768;
}

function setSidebarCollapsed(collapsed: boolean) {
  try {
    localStorage.setItem("sidebar", collapsed ? "collapsed" : "expanded");
  } catch {}
  window.dispatchEvent(new Event("sidebar-change"));
}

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
  logout: (
    <>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5M21 12H9" />
    </>
  ),
  lock: (
    <>
      <rect width="18" height="11" x="3" y="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </>
  ),
};

type Tab = {
  href: string;
  label: string;
  icon: string;
  needsConnection: boolean;
};

const GROUPS: { title: string; tabs: Tab[] }[] = [
  {
    title: "Setup",
    tabs: [
      { href: "/", label: "Connection", icon: "connection", needsConnection: false },
    ],
  },
  {
    title: "Store",
    tabs: [
      { href: "/products", label: "Products", icon: "products", needsConnection: true },
      { href: "/customers", label: "Customers", icon: "customers", needsConnection: true },
      { href: "/orders", label: "Orders", icon: "orders", needsConnection: true },
      { href: "/draft-orders", label: "Draft Orders", icon: "draftOrders", needsConnection: true },
      { href: "/carts", label: "Carts", icon: "carts", needsConnection: true },
    ],
  },
];

function Icon({ name, size = 18 }: { name: string; size?: number }) {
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
      className="shrink-0"
    >
      {ICONS[name]}
    </svg>
  );
}

function NavItem({
  tab,
  active,
  disabled,
  collapsed,
}: {
  tab: Tab;
  active: boolean;
  disabled: boolean;
  collapsed: boolean;
}) {
  const base = `group relative flex items-center gap-3 rounded-lg py-2.5 text-sm transition-colors ${
    collapsed ? "justify-center px-0" : "px-3"
  }`;

  if (disabled) {
    return (
      <span
        title="Connect a Shopify store first"
        className={`${base} cursor-not-allowed text-zinc-300 dark:text-zinc-700`}
      >
        <Icon name={tab.icon} />
        {!collapsed && (
          <>
            <span>{tab.label}</span>
            <span className="ml-auto">
              <Icon name="lock" size={12} />
            </span>
          </>
        )}
      </span>
    );
  }

  return (
    <Link
      href={tab.href}
      title={collapsed ? tab.label : undefined}
      className={`${base} ${
        active
          ? "bg-emerald-500/10 font-medium text-emerald-700 dark:text-emerald-400"
          : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
      }`}
    >
      {active && !collapsed && (
        <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-emerald-500" />
      )}
      <span className={active ? "text-emerald-600 dark:text-emerald-400" : ""}>
        <Icon name={tab.icon} />
      </span>
      {!collapsed && <span>{tab.label}</span>}
    </Link>
  );
}

export default function Sidebar() {
  const { session, token, loading } = useConnection();
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    getCollapsedSnapshot,
    () => false,
  );

  const toggleCollapse = () => setSidebarCollapsed(!collapsed);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  };

  const statusDot = (
    <span
      className={`h-2 w-2 shrink-0 rounded-full ${
        loading
          ? "animate-pulse bg-amber-400"
          : token
            ? "bg-emerald-500"
            : "bg-zinc-300 dark:bg-zinc-600"
      }`}
    />
  );

  return (
    <aside
      className={`sticky top-0 flex h-screen shrink-0 flex-col border-r border-black/8 bg-white transition-[width] duration-200 dark:border-white/10 dark:bg-zinc-950 ${
        collapsed ? "w-16" : "w-64"
      }`}
    >
      <button
        type="button"
        onClick={toggleCollapse}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className="absolute -right-3 top-16 z-30 flex h-6 w-6 items-center justify-center rounded-full border border-black/10 bg-white text-zinc-500 shadow-sm transition-colors hover:text-zinc-800 dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={collapsed ? "" : "rotate-180"}
        >
          <path d="m9 18 6-6-6-6" />
        </svg>
      </button>

      <div
        className={`flex h-16 items-center gap-3 border-b border-black/8 dark:border-white/10 ${
          collapsed ? "justify-center px-2" : "px-5"
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/shopify.webp"
          alt="Shopify"
          className="h-9 w-9 shrink-0 object-contain"
        />
        {!collapsed && (
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-semibold text-black dark:text-zinc-50">
              Shopify Connector
            </span>
            <span className="text-xs text-zinc-400">Marketplace</span>
          </div>
        )}
      </div>

      <nav className="flex flex-1 flex-col gap-4 overflow-y-auto p-2 md:p-3">
        {GROUPS.map((group) => (
          <div key={group.title} className="flex flex-col gap-1">
            {!collapsed && (
              <span className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                {group.title}
              </span>
            )}
            {group.tabs.map((tab) => (
              <NavItem
                key={tab.href}
                tab={tab}
                active={pathname === tab.href}
                disabled={tab.needsConnection && !token}
                collapsed={collapsed}
              />
            ))}
          </div>
        ))}
      </nav>

      <div
        className={`flex flex-col gap-2 border-t border-black/8 dark:border-white/10 ${
          collapsed ? "items-center p-2" : "p-3"
        }`}
      >
        {collapsed ? (
          <div className="flex h-9 w-9 items-center justify-center" title={token ? token.shop : "Not connected"}>
            {statusDot}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-900/60">
            {statusDot}
            <div className="flex min-w-0 flex-col leading-tight">
              <span className="text-[11px] text-zinc-400">
                {loading ? "Checking…" : token ? "Connected" : "Not connected"}
              </span>
              {token && (
                <span className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {token.shop}
                </span>
              )}
            </div>
          </div>
        )}

        <ThemeToggle collapsed={collapsed} />

        {session &&
          (collapsed ? (
            <button
              onClick={logout}
              aria-label="Sign out"
              title={`Sign out (${session.email})`}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
            >
              <Icon name="logout" />
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-lg px-2 py-1">
              <Avatar label={session.email.charAt(0).toUpperCase()} size="sm" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-xs font-medium text-black dark:text-zinc-50">
                  {session.email}
                </span>
                <button
                  onClick={logout}
                  className="flex items-center gap-1 text-left text-[11px] text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                >
                  <Icon name="logout" size={11} />
                  Sign out
                </button>
              </div>
            </div>
          ))}
      </div>
    </aside>
  );
}
