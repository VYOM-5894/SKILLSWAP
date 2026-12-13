"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { UserProfile } from "@/lib/types";

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  pendingIncomingCount: number;
  refreshUser: () => Promise<void>;
  refreshSwapBadge: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  pendingIncomingCount: 0,
  refreshUser: async () => {},
  refreshSwapBadge: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingIncomingCount, setPendingIncomingCount] = useState(0);

  const refreshSwapBadge = useCallback(async () => {
    try {
      const res = await fetch("/api/swaps", { cache: "no-store" });
      if (!res.ok) {
        setPendingIncomingCount(0);
        return;
      }
      const data = (await res.json()) as {
        swaps?: Array<{ status: string; isSender: boolean }>;
      };
      const count = (data.swaps || []).filter(
        (s) => s.status === "pending" && !s.isSender
      ).length;
      setPendingIncomingCount(count);
    } catch {
      setPendingIncomingCount(0);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { user: UserProfile | null };
        setUser(data.user);
        if (data.user) {
          await refreshSwapBadge();
        } else {
          setPendingIncomingCount(0);
        }
      } else {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, [refreshSwapBadge]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setPendingIncomingCount(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        pendingIncomingCount,
        refreshUser,
        refreshSwapBadge,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
