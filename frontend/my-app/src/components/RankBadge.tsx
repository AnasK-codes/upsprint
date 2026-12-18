import { cn } from "@/utils/cn";

const style = [
  "bg-[#f9a825] text-white shadow-[0_2px_6px_rgb(249_168_37/45%)]",
  "bg-[#b9c2d6] text-white shadow-[0_2px_6px_rgb(120_134_170/40%)]",
  "bg-[#f2873f] text-white shadow-[0_2px_6px_rgb(242_135_63/40%)]",
];

/** Top three get a medal colour; everyone else a quiet number. */
export function RankBadge({ rank, className }: { rank: number; className?: string }) {
  return (
    <span className={cn("inline-flex size-8 items-center justify-center rounded-full text-sm font-bold tabular-nums",
      rank <= 3 ? style[rank - 1] : "bg-cream/70 text-ink", className)}>
      {rank}
    </span>
  );
}
