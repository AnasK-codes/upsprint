"use client";

import { useId, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Tabs as TabsPrimitive } from "radix-ui";
import { cn } from "@/utils/cn";
import { SlidingPill, useDesktopMotion } from "@/components/ui/sliding-pill";

export type PillItem<T extends string> = { value: T; label: string; icon?: ReactNode };

/**
 * Segmented pill control with a sliding active indicator (Radix Tabs + framer-motion layout animation).
 * `tone="dark"` gives the espresso active pill used for the hero view switcher.
 */
export function PillTabs<T extends string>({ value, onValueChange, items, label, tone = "light", jelly = false, className }: {
  value: T | null;
  onValueChange: (value: T) => void;
  items: PillItem<T>[];
  label: string;
  tone?: "light" | "dark";
  /** Desktop only: the indicator stretches toward the new tab, then its trailing edge catches up. */
  jelly?: boolean;
  className?: string;
}) {
  const id = useId();
  const reduce = useReducedMotion();
  const sliding = useDesktopMotion() && jelly;
  return (
    <TabsPrimitive.Root value={value ?? ""} onValueChange={(next) => onValueChange(next as T)} activationMode="manual">
      <TabsPrimitive.List aria-label={label}
        className={cn("relative inline-flex items-center gap-1 rounded-full border border-cream-high/55 bg-cream/45 p-1 shadow-sm backdrop-blur-[3px]", className)}>
        {sliding && <SlidingPill className={cn("rounded-full shadow-sm", tone === "dark" ? "bg-ink" : "bg-cream-high")} />}
        {items.map((item) => {
          const active = item.value === value;
          return (
            <TabsPrimitive.Trigger key={item.value} value={item.value}
              // Radix builds these from useId, which can differ between the server render and hydration in dev.
              // There are no tab panels here, so use a stable id and drop aria-controls.
              id={`${label.toLowerCase().replace(/\W+/g, "-")}-tab-${item.value}`} aria-controls={undefined}
              className={cn(
                "relative inline-flex min-h-9 items-center justify-center gap-2 rounded-full px-2.5 sm:px-4 text-xs font-semibold whitespace-nowrap transition-colors duration-150 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                active ? (tone === "dark" ? "text-cream-high" : "text-ink") : "text-muted hover:text-ink",
              )}>
              {active && !sliding && (
                <motion.span layoutId={`pill-${id}`} aria-hidden="true"
                  transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 36 }}
                  className={cn("absolute inset-0 rounded-full shadow-sm", tone === "dark" ? "bg-ink" : "bg-cream-high")} />
              )}
              <span className="relative z-10 inline-flex items-center gap-2">{item.icon}{item.label}</span>
            </TabsPrimitive.Trigger>
          );
        })}
      </TabsPrimitive.List>
    </TabsPrimitive.Root>
  );
}
