"use client";

import { useState, type ReactNode } from "react";
import { usePointerDecoration } from "@/hooks/usePointerDecoration";

type Comet = typeof import("@/components/ui/comet-card").CometCard;

export function HoverComet({ children, depth = 2 }: { children: ReactNode; depth?: number }) {
  const [Effect, setEffect] = useState<Comet>();
  const allowed = usePointerDecoration();
  return (
    <div className="h-full" onPointerEnter={(event) => {
      if (event.pointerType !== "mouse" || !allowed || Effect) return;
      void import("@/components/ui/comet-card").then(({ CometCard }) => setEffect(() => CometCard)).catch(() => {});
    }}>
      {allowed && Effect ? <Effect className="h-full" rotateDepth={depth} translateDepth={depth}>{children}</Effect> : children}
    </div>
  );
}
