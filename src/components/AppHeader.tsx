"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cloud, CloudOff, LogOut, Moon, Sun, Wallet } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useTheme } from "@/components/ThemeProvider";

export function AppHeader() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { isConfigured, userEmail, isAuthenticated, signOut } = useAuth();
  const isActualRoute = pathname.startsWith("/actual");

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link
          href={isActualRoute ? "/actual" : "/"}
          className="group flex items-center gap-2.5 focus:outline-none"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-text)] transition-transform duration-150 group-hover:scale-[1.03]">
            <Wallet className="h-4 w-4" />
          </div>
          <span className="text-[15px] font-semibold tracking-tight text-[var(--text)]">
            Ledger
          </span>
        </Link>

        {isAuthenticated && (
          <nav
            aria-label="Budget mode"
            className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5"
          >
            <Link
              href="/"
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                !isActualRoute
                  ? "bg-[var(--accent)] text-[var(--accent-text)] shadow-xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text)]"
              }`}
            >
              Planned
            </Link>
            <Link
              href="/actual"
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                isActualRoute
                  ? "bg-[var(--accent)] text-[var(--accent-text)] shadow-xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text)]"
              }`}
            >
              Actual
            </Link>
          </nav>
        )}

        <div className="flex items-center gap-2">
          {isAuthenticated && (
            <div
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium sm:inline-flex ${
                isConfigured
                  ? "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]"
                  : "border-amber-300/60 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
              }`}
              title={
                isConfigured
                  ? `Synced to cloud as ${userEmail ?? ""}`
                  : "Supabase is not configured. Data is stored only in this browser."
              }
            >
              {isConfigured ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-[var(--income)]" />
                  <span className="max-w-[160px] truncate">{userEmail}</span>
                </>
              ) : (
                <>
                  <CloudOff className="h-3.5 w-3.5" />
                  <span>Local Preview</span>
                </>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          {isAuthenticated && (
            <button
              type="button"
              onClick={signOut}
              aria-label={isConfigured ? "Sign out" : "Exit preview"}
              title={isConfigured ? "Sign out" : "Exit local preview"}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {isConfigured ? "Sign out" : "Exit"}
              </span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
