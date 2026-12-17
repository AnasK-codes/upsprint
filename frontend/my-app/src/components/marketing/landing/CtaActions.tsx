"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { API_BASE } from "@/services/api";
import { cn } from "@/utils/cn";

const ring = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function CtaActions() {
  const { isAuthenticated } = useAuth();
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
      {isAuthenticated ? (
        <Link href="/profile" className={cn("inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-cream-high shadow-md transition-opacity hover:opacity-90", ring)}>
          Open your profile <ArrowRight className="size-4" aria-hidden />
        </Link>
      ) : (
        <a href={`${API_BASE}/auth/google`} className={cn("inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-cream-high shadow-md transition-opacity hover:opacity-90", ring)}>
          Start your free sprint <ArrowRight className="size-4" aria-hidden />
        </a>
      )}
      <Link href="/leaderboard?tab=groups" className={cn("inline-flex min-h-12 items-center rounded-full border border-cream-high bg-cream-high/80 px-5 text-sm font-semibold text-ink transition-colors hover:bg-cream-high", ring)}>
        Join a study group
      </Link>
    </div>
  );
}
