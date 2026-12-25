"use client";

import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AppHeader } from "@/components/AppHeader";
import { AuthScreen } from "@/components/AuthScreen";

export function AppShell({ children }: { children: ReactNode }) {
  const { loading, isAuthenticated } = useAuth();

  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader />
      {loading ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="flex items-center gap-2.5 text-sm text-[var(--text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading...</span>
          </div>
        </div>
      ) : !isAuthenticated ? (
        <AuthScreen />
      ) : (
        <div className="flex-1">{children}</div>
      )}
    </div>
  );
}
