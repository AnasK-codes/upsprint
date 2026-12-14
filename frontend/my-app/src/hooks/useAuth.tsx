"use client";

import {
  createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import { type UserProfile, api } from "@/services/api";
import { groupInviteHref, pendingGroupInvite } from "@/utils/groupInvite";

export function needsOnboarding(user: UserProfile) {
  return user.onboardingStep !== undefined && user.onboardingStep < 4;
}

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  login: (destination?: string) => Promise<void>;
  finishOnboardingStep: (step: number) => Promise<number>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const initialRequest = useRef<AbortController>(null);

  useEffect(() => {
    const request = new AbortController();
    initialRequest.current = request;
    api.getProfile(request.signal)
      .then((profile) => { if (!request.signal.aborted) setUser(profile); })
      .catch(() => { if (!request.signal.aborted) setUser(null); })
      .finally(() => { if (!request.signal.aborted) setLoading(false); });
    return () => request.abort();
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
    } catch (err) {
      console.error("Logout failed", err);
    }
    initialRequest.current?.abort();
    setUser(null);
    setLoading(false);
    router.push("/login");
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, finishOnboardingStep, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
