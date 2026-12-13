"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function MarketingFooter() {
  const pathname = usePathname();
  if (!["/", "/login", "/signup"].includes(pathname)) return null;

  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-gutter py-6 text-sm text-muted sm:px-6">
        <Link href="/" className="font-semibold text-ink">UpSprint</Link>
        <p>Track your coding practice and compete with friends.</p>
        <Link href="/leaderboard" className="text-accent hover:underline">View leaderboard</Link>
      </div>
    </footer>
  );
}
