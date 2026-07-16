"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type Session = { userId: string; email: string; name?: string };

// Redacted connection summary held client-side (no secrets). The full token
// with access_token/refresh_token is only fetched via /reveal after a password.
export type TokenPayload = {
  shop: string;
  expires_at?: number;
  refresh_token_expires_at?: number;
  scopes?: string[];
  source?: "oauth" | "manual";
  status?: "connected" | "needs_action";
  refreshable?: boolean;
  has_refresh_token?: boolean;
  reason?: string;
};

type ConnectionCtx = {
  session: Session | null;
  token: TokenPayload | null;
  loading: boolean;
  reload: () => Promise<void>;
};

const Context = createContext<ConnectionCtx>({
  session: null,
  token: null,
  loading: true,
  reload: async () => {},
});

export function useConnection() {
  return useContext(Context);
}

export default function Providers({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [token, setToken] = useState<TokenPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const me = await fetch("/api/auth/me");
      if (!me.ok) {
        setSession(null);
        setToken(null);
        return;
      }
      setSession((await me.json()) as Session);
      const t = await fetch("/marketplace/SHOPIFY/token");
      setToken(t.ok ? ((await t.json()) as TokenPayload) : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void reload(), 0);
    return () => clearTimeout(t);
  }, [reload]);

  return (
    <Context.Provider value={{ session, token, loading, reload }}>
      {children}
    </Context.Provider>
  );
}
