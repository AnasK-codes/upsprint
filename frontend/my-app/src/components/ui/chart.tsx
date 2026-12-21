"use client";

import { type ComponentProps, type ReactElement } from "react";
import { ResponsiveContainer, Tooltip } from "recharts";
import { cn } from "@/utils/cn";

/** The parts of shadcn's chart wrapper this app uses: a sized container and a themed tooltip. */
export function ChartContainer({ className, children, label }: { className?: string; label: string; children: ReactElement }) {
  return (
    <div role="group" aria-label={label} className={cn("w-full min-w-0 text-xs [&_.recharts-polar-grid_*]:stroke-[rgb(120_53_15/28%)] [&_.recharts-surface]:outline-none [&_.recharts-surface:focus-visible]:outline-2 [&_.recharts-surface:focus-visible]:outline-accent", className)}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 300, height: 250 }}>{children}</ResponsiveContainer>
    </div>
  );
}

export const ChartTooltip = Tooltip;

export function ChartTooltipContent({ active, payload, value }: Partial<ComponentProps<typeof Tooltip>> & {
  payload?: ReadonlyArray<{ payload: Record<string, unknown> }>;
  value: (row: Record<string, unknown>) => { title: string; detail: string };
}) {
  if (!active || !payload?.length) return null;
  const { title, detail } = value(payload[0].payload);
  return (
    <div className="max-w-56 rounded-xl border border-white bg-cream-high px-3 py-2 text-xs text-ink shadow-lg [overflow-wrap:anywhere]">
      <p className="font-semibold">{title}</p>
      <p className="text-muted">{detail}</p>
    </div>
  );
}
