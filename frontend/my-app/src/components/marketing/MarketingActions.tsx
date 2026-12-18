"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { API_BASE } from "@/services/api";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/utils/cn";

export function MarketingActions({ showLeaderboard = false, final = false }: { showLeaderboard?: boolean; final?: boolean }) {
  const { isAuthenticated } = useAuth();
  const className = cn(buttonVariants(), "min-h-11", final && "bg-white text-[#1e3a8a] hover:bg-blue-50");
  return (
    <div className={cn("flex flex-wrap items-center gap-3", showLeaderboard && "max-sm:flex-col max-sm:items-start md:max-lg:flex-col md:max-lg:items-start")}>
      {isAuthenticated ? (
        <Link href="/profile" className={className}>Open your profile <ArrowRight aria-hidden /></Link>
      ) : (
        <a href={`${API_BASE}/auth/google`} className={className}>Get started free with Google <ArrowRight aria-hidden /></a>
      )}
      {showLeaderboard && <Link href={isAuthenticated ? "/leaderboard" : "/login"} className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}>View live leaderboard</Link>}
    </div>
  );
}
