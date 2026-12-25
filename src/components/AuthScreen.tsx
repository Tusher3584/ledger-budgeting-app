"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CloudOff,
  Loader2,
  Lock,
  Mail,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

export function AuthScreen() {
  const { isConfigured, signIn, signUp, enterLocalPreview } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signin") {
        const res = await signIn(email, password);
        if (res.error) setError(res.error);
      } else {
        const res = await signUp(email, password);
        if (res.error) {
          setError(res.error);
        } else if (res.needsEmailConfirmation) {
          setInfoMessage(
            "Account created. Check your email inbox to confirm your address, then sign in."
          );
          setMode("signin");
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!isConfigured) {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-lg flex-col justify-center px-4 py-12">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
              <CloudOff className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-[var(--text)]">
                Connect Supabase for Cloud Sync
              </h1>
              <p className="text-sm text-[var(--text-muted)]">
                Backend credentials are not configured yet
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
            To sync your monthly budgets across your PC and phone with account
            login and Row Level Security, add your Supabase credentials to{" "}
            <code className="rounded bg-[var(--surface-subtle)] px-1.5 py-0.5 text-xs font-medium text-[var(--text)]">
              .env.local
            </code>{" "}
            and run{" "}
            <code className="rounded bg-[var(--surface-subtle)] px-1.5 py-0.5 text-xs font-medium text-[var(--text)]">
              supabase/schema.sql
            </code>
            .
          </p>

          <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-secondary)]">
            <div>NEXT_PUBLIC_SUPABASE_URL=https://...supabase.co</div>
            <div>NEXT_PUBLIC_SUPABASE_ANON_KEY=...</div>
          </div>

          <div className="mt-6 border-t border-[var(--border)] pt-5">
            <p className="text-xs text-[var(--text-muted)]">
              Want to try the interface right now? Local Preview stores data
              only in this browser and does{" "}
              <strong className="font-medium text-[var(--text-secondary)]">
                not
              </strong>{" "}
              sync to the cloud.
            </p>
            <button
              type="button"
              onClick={enterLocalPreview}
              className="mt-3 w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
            >
              Open Local Preview (Browser Only)
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-text)]">
            <Wallet className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text)]">
            {mode === "signin" ? "Sign in to Ledger" : "Create your account"}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {mode === "signin"
              ? "Access your monthly budgets across all your devices."
              : "Your monthly budgets sync securely to your account."}
          </p>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-[var(--expense-border)] bg-[var(--expense-bg)] px-3 py-2.5 text-sm text-[var(--expense)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {infoMessage && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-[var(--income-border)] bg-[var(--income-bg)] px-3 py-2.5 text-sm text-[var(--income)]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{infoMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-3 pl-9 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                id="auth-password"
                type="password"
                autoComplete={
                  mode === "signin" ? "current-password" : "new-password"
                }
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-3 pl-9 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>

        <div className="mt-5 text-center text-sm text-[var(--text-muted)]">
          {mode === "signin" ? (
            <>
              New here?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                  setInfoMessage(null);
                }}
                className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setError(null);
                  setInfoMessage(null);
                }}
                className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
