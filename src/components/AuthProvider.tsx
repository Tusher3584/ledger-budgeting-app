"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import type { StorageMode } from "@/types/budget";

const LOCAL_PREVIEW_SESSION_KEY = "ledger_local_preview_active_v1";
const LOCAL_PREVIEW_USER_ID = "local-preview-user";

interface AuthContextValue {
  isConfigured: boolean;
  loading: boolean;
  user: User | null;
  userId: string | null;
  userEmail: string | null;
  storageMode: StorageMode;
  isAuthenticated: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string
  ) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  enterLocalPreview: () => void;
  exitLocalPreview: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [localPreviewActive, setLocalPreviewActive] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      const saved = window.localStorage.getItem(LOCAL_PREVIEW_SESSION_KEY);
      setLocalPreviewActive(saved === "true");
      setLoading(false);
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) {
          setUser(data.session?.user ?? null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (mounted) {
          setUser(null);
          setLoading(false);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUser(session?.user ?? null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return { error: "Supabase is not configured." };
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return { error: error ? error.message : null };
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return {
        error: "Supabase is not configured.",
        needsEmailConfirmation: false,
      };
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });
    if (error) {
      return { error: error.message, needsEmailConfirmation: false };
    }
    const needsEmailConfirmation = Boolean(data.user && !data.session);
    return { error: null, needsEmailConfirmation };
  }, []);

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured) {
      window.localStorage.removeItem(LOCAL_PREVIEW_SESSION_KEY);
      setLocalPreviewActive(false);
      return;
    }
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
  }, []);

  const enterLocalPreview = useCallback(() => {
    window.localStorage.setItem(LOCAL_PREVIEW_SESSION_KEY, "true");
    setLocalPreviewActive(true);
  }, []);

  const exitLocalPreview = useCallback(() => {
    window.localStorage.removeItem(LOCAL_PREVIEW_SESSION_KEY);
    setLocalPreviewActive(false);
  }, []);

  const storageMode: StorageMode = isSupabaseConfigured
    ? "supabase"
    : "local-preview";

  const isAuthenticated = isSupabaseConfigured
    ? Boolean(user)
    : localPreviewActive;

  const userId = isSupabaseConfigured
    ? user?.id ?? null
    : localPreviewActive
      ? LOCAL_PREVIEW_USER_ID
      : null;

  const userEmail = isSupabaseConfigured
    ? user?.email ?? null
    : localPreviewActive
      ? "Local Preview"
      : null;

  return (
    <AuthContext.Provider
      value={{
        isConfigured: isSupabaseConfigured,
        loading,
        user,
        userId,
        userEmail,
        storageMode,
        isAuthenticated,
        signIn,
        signUp,
        signOut,
        enterLocalPreview,
        exitLocalPreview,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
