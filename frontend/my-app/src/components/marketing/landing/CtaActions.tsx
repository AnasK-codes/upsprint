"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/utils/cn";

const ring = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function CtaActions({ tone = "light" }: { tone?: "light" | "dark" }) {
  const { isAuthenticated, loading } = useAuth();
  // Until the session check finishes, keep the real destinations: /login would bounce a signed-in user back home.
  const signedOut = !loading && !isAuthenticated;
  const primary = cn("inline-flex min-h-12 items-center gap-2 rounded-full px-6 text-sm font-semibold shadow-md transition-[opacity,transform] hover:opacity-90 motion-safe:hover:scale-[1.04]", tone === "dark" ? "bg-[#fff4e2] text-[#2b0f15]" : "bg-ink text-cream-high", ring);
  const secondary = cn("inline-flex min-h-12 items-center rounded-full border px-5 text-sm font-semibold transition-colors", tone === "dark" ? "border-white/30 text-[#fff4e2] hover:bg-white/10" : "border-cream-high bg-cream-high/80 text-ink hover:bg-cream-high", ring);
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
      <Link href={signedOut ? "/login" : "/leaderboard"} className={primary}>
        {isAuthenticated ? "View the leaderboard" : "Start your free sprint"} <ArrowRight className="size-4" aria-hidden />
      </Link>
      <Link href={signedOut ? "/login" : "/leaderboard?tab=groups"} className={secondary}>
        Join a study group
      </Link>
    </div>
  );
}
