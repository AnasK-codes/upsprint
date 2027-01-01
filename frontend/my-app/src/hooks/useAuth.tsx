"use client";

import {
  createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import { type UserProfile, ApiError, SESSION_ENDED, api } from "@/services/api";
import { useToast } from "@/hooks/useToast";
import { groupInviteHref, pendingGroupInvite } from "@/utils/groupInvite";

export function needsOnboarding(user: UserProfile) {
  return user.onboardingStep !== undefined && user.onboardingStep < 4;
}

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  /** The API has not answered yet, so nobody knows whether this visitor is signed in. */
  unreachable: boolean;
  login: (destination?: string) => Promise<void>;
  finishOnboardingStep: (step: number) => Promise<number>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
}

/** Waits between attempts to read the session while the API is unreachable, in milliseconds. */
const RETRY_MS = [2_000, 5_000, 10_000, 20_000];

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreachable, setUnreachable] = useState(false);
  const { error: showError } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const initialRequest = useRef<AbortController>(null);

  useEffect(() => {
    const request = new AbortController();
    initialRequest.current = request;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const settle = (profile: UserProfile | null) => { setUser(profile); setUnreachable(false); setLoading(false); };
    function load(attempt: number) {
      api.getProfile(request.signal).then(
        (profile) => { if (!request.signal.aborted) settle(profile); },
        (error: unknown) => {
          if (request.signal.aborted) return;
          // Only a 4xx answer means "not signed in". An outage must not look like a sign-out.
          if (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 429) return settle(null);
          setUnreachable(true);
          retry = setTimeout(() => load(attempt + 1), RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)]);
        },
      );
    }
    load(0);
    request.signal.addEventListener("abort", () => clearTimeout(retry));
    return () => request.abort();
  }, []);

  useEffect(() => {
    const ended = () => setUser(null);
    window.addEventListener(SESSION_ENDED, ended);
    return () => window.removeEventListener(SESSION_ENDED, ended);
  }, []);

  useEffect(() => {
    if (loading) return;
    if (user && ["/login", "/signup"].includes(pathname)) {
      const invite = pendingGroupInvite();
      router.replace(needsOnboarding(user) ? "/onboarding" : invite ? groupInviteHref(invite) : "/");
    }
    if (!user && ["/profile", "/onboarding"].some((route) => pathname === route || pathname.startsWith(route + "/"))) {
      router.replace("/login");
    }
  }, [user, loading, pathname, router]);

  const login = useCallback(async (destination = "/") => {
    // Use the canonical profile after the httpOnly session cookie is set.
    const profile = await api.getProfile();
    initialRequest.current?.abort();
    setUser(profile);
    setUnreachable(false);
    setLoading(false);
    const invite = pendingGroupInvite();
    router.replace(needsOnboarding(profile) ? "/onboarding" : invite ? groupInviteHref(invite) : destination);
  }, [router]);

  async function finishOnboardingStep(step: number) {
    const { onboardingStep } = await api.advanceOnboarding(step);
    setUser((current) => current && {
      ...current, onboardingStep: Math.max(current.onboardingStep ?? 0, onboardingStep),
    });
    return onboardingStep;
  }

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // The cookie is still valid, so saying "signed out" on a shared computer would be wrong.
      showError("Couldn’t sign you out. Check your connection and try again.");
      return;
    }
    initialRequest.current?.abort();
    setUser(null);
    setLoading(false);
    router.push("/login");
  };

  return (
    <AuthContext.Provider value={{ user, loading, unreachable, login, finishOnboardingStep, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
