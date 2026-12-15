"use client";

import { useState, type ReactNode } from "react";
import { usePointerDecoration } from "@/hooks/usePointerDecoration";

type CoverEffect = typeof import("@/components/ui/cover").Cover;

export function HeroEmphasis({ children }: { children: ReactNode }) {
  const [Effect, setEffect] = useState<CoverEffect>();
  const [hovered, setHovered] = useState(false);
  const allowed = usePointerDecoration();
  const enabled = allowed && hovered && Effect;
  return (
    <span className="relative inline-block text-accent" onPointerEnter={(event) => {
      if (event.pointerType !== "mouse" || !allowed) return;
      setHovered(true);
      if (!Effect) void import("@/components/ui/cover").then(({ Cover }) => setEffect(() => Cover)).catch(() => {});
    }} onPointerLeave={() => setHovered(false)}>
      <span className={enabled ? "opacity-0" : undefined}>{children}</span>
      {enabled && (
        <span aria-hidden="true" className="absolute inset-0 text-nowrap">
          <Effect className="text-accent group-hover/cover:text-white [&]:p-0">{children}</Effect>
        </span>
      )}
    </span>
  );
}
