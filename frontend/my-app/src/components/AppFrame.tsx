"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";
import { MarketingFooter } from "@/components/MarketingFooter";

/**
 * The landing page paints its own Solar canvas and navigation. Every other page shares this frame:
 * the same warm artwork and grain behind a floating glass navigation bar.
 */
export function AppFrame({ children }: { children: ReactNode }) {
  const landing = usePathname() === "/";
  if (landing) return <main id="main-content" tabIndex={-1} className="w-full flex-1 scroll-mt-20">{children}</main>;
  return (
    <div className="solar-canvas solar-app flex flex-1 flex-col">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="relative z-10 w-full flex-1 scroll-mt-24">{children}</main>
      <MarketingFooter />
    </div>
  );
}
