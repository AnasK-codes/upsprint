"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { useAnimate } from "@/components/leaderboard/Flair";
import { cn } from "@/utils/cn";

/**
 * Bento grid adapted from Magic UI (MIT), restyled with the UpSprint tokens. Rows size to their
 * content instead of a fixed 22rem, so charts, tables and forms never clip.
 */
export function BentoGrid({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("grid w-full grid-cols-1 gap-4 md:grid-cols-6 lg:gap-5", className)}>{children}</div>;
}

/** Rise-and-fade the first time a card scrolls into view. Nothing moves with reduced motion. */
export function useReveal(delay = 0) {
  const animate = useAnimate();
  return animate
    ? { initial: { opacity: 0, y: 28 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "0px 0px -40px 0px" }, transition: { duration: 0.55, delay, ease: "easeOut" as const } }
    : {};
}

export function BentoCard({ name, description, Icon, aside, centered, className, children }: {
  name: string; description?: string; Icon: LucideIcon; aside?: ReactNode; centered?: boolean; className?: string; children: ReactNode;
}) {
  const reveal = useReveal();
  const id = `panel-${name.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <motion.section {...reveal} aria-labelledby={id} className={cn("solar-panel relative flex min-w-0 flex-col overflow-hidden p-4 sm:p-6", className)}>
      <div className={cn("relative mb-4 flex flex-wrap items-start gap-3", centered ? "justify-center text-center" : "justify-between")}>
        <div className={cn("flex min-w-0 items-start gap-3", centered && "flex-col items-center gap-2")}>
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#e2561b]/20 bg-[#f97316]/10 text-[#c2410c]"><Icon className="size-5" strokeWidth={1.8} /></span>
          <div className="min-w-0">
            <h3 id={id} className="font-display text-lg leading-tight font-bold text-ink">{name}</h3>
            {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
          </div>
        </div>
        {aside}
      </div>
      <div className="relative min-w-0 flex-1">{children}</div>
    </motion.section>
  );
}
