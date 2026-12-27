"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function MarketingFooter() {
  const pathname = usePathname();
  if (!["/login", "/signup", "/privacy", "/terms"].includes(pathname)) return null;

  return (
    <footer className="relative z-10 px-3 pb-4 sm:px-6">
      <div className="solar-panel mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 !rounded-full px-6 py-4 text-sm text-muted">
        <Link href="/" className="font-semibold text-ink">UpSprint</Link>
        <p>Track your coding practice and compete with friends.</p>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-4">
          <Link href="/leaderboard" className="text-accent hover:underline">View leaderboard</Link>
          <Link href="/privacy" className="text-accent hover:underline">Privacy</Link>
          <Link href="/terms" className="text-accent hover:underline">Terms</Link>
        </nav>
      </div>
    </footer>
  );
}
