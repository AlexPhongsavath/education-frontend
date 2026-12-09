import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { api, getToken, setToken, setUnauthorizedHandler } from "../lib/api";
import type { Me } from "../lib/types";

interface AuthValue {
  me: Me | null;
  loading: boolean;
  signIn: (token: string, me: Me) => void;
  signOut: () => void;
  refresh: () => Promise<unknown>;
  can: (perm: string) => boolean;
  canAny: (perms: readonly string[]) => boolean;
}
const Ctx = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["me"], queryFn: () => (getToken() ? api<Me>("/me") : Promise.resolve(null)), staleTime: 60_000, retry: false });
  const signOut = useCallback(() => {
    setToken(null);
    qc.setQueryData(["me"], null);
    qc.removeQueries({ predicate: (x) => x.queryKey[0] !== "site" && x.queryKey[0] !== "me" });
  }, [qc]);
  useEffect(() => {
    setUnauthorizedHandler(signOut);
  }, [signOut]);
  const value = useMemo<AuthValue>(() => {
    const me = q.data ?? null;
    const can = (p: string) => !!me && (me.permissions.includes("*") || me.permissions.includes(p));
    return {
      me,
      loading: q.isLoading,
      signIn: (token, m) => {
        setToken(token);
        qc.setQueryData(["me"], m);
      },
      signOut,
      refresh: () => q.refetch(),
      can,
      canAny: (ps) => ps.some(can),
    };
  }, [q.data, q.isLoading, qc, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth outside AuthProvider");
  return v;
}
