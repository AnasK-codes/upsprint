import { cn } from "@/utils/cn";

const tones = {
  success: { dot: "bg-success", text: "text-success", ring: "border-success/30" },
  warning: { dot: "bg-warning", text: "text-warning", ring: "border-warning/30" },
};

/** After Untitled UI's "modern" badge group: an inner badge with a status dot, then the message. */
export function BadgeGroup({ badge, tone, children }: { badge: string; tone: keyof typeof tones; children: React.ReactNode }) {
  const color = tones[tone];
  return (
    <span className={cn("inline-flex max-w-full items-center gap-2 rounded-[10px] border bg-cream-high/90 py-1 pr-2.5 pl-1 text-xs shadow-xs", color.ring)}>
      <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-md border bg-white/70 px-1.5 py-0.5 font-semibold tabular-nums", color.ring, color.text)}>
        <span aria-hidden className={cn("size-1.5 rounded-full", color.dot)} />{badge}
      </span>
      <span className="min-w-0 font-medium text-ink [overflow-wrap:anywhere]">{children}</span>
    </span>
  );
}
