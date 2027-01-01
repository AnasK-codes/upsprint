"use client";

import type { ReactNode } from "react";
import { usePathname, useSelectedLayoutSegment } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/Navbar";
import { MarketingFooter } from "@/components/MarketingFooter";

/**
 * The landing page paints its own Solar canvas and navigation. Every other page shares this frame:
 * the same warm colours and grain, with its own highlight pattern, behind a floating glass navigation bar.
 */
export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const segment = useSelectedLayoutSegment();
  const { unreachable } = useAuth();
  const notFound = segment === "/_not-found";
  // Not the pathname: when Vercel regenerates the cached home page it reports "/index", which
  // rendered the app navigation into the landing page and broke hydration.
  const landing = segment === null;
  const auth = ["/login", "/signup", "/forgot-password", "/reset-password"].includes(pathname);
  // Picks the page's highlight pattern (see globals.css).
  const bg = pathname.split("/")[1];
  if (landing) return <main id="main-content" tabIndex={-1} className="w-full flex-1 scroll-mt-20">{children}</main>;
  if (notFound) return <main id="main-content" tabIndex={-1} className="w-full flex-1">{children}</main>;
  if (auth) return (
    <div data-bg={bg} className="solar-canvas solar-app flex flex-1 flex-col">
      <main id="main-content" tabIndex={-1} className="relative z-10 w-full flex-1">{children}</main>
    </div>
  );
  return (
    <div data-bg={bg} className="solar-canvas solar-app flex flex-1 flex-col">
      <Navbar />
      {unreachable && <p role="status" className="relative z-10 mx-auto mt-4 rounded-full solar-panel px-4 py-2 text-sm text-ink">UpSprint isn’t responding yet. Trying again…</p>}
      <main id="main-content" tabIndex={-1} className="relative z-10 w-full flex-1 scroll-mt-24">{children}</main>
      <MarketingFooter />
    </div>
  );
}
