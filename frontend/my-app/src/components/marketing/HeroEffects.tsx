"use client";

import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";

const Cover = dynamic(() => import("@/components/ui/cover").then((module) => module.Cover));
const CometCard = dynamic(() => import("@/components/ui/comet-card").then((module) => module.CometCard));

export function HeroEmphasis({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);
  return (
    <span className="inline-block text-accent" onPointerEnter={(event) => {
      if (event.pointerType === "mouse" && !matchMedia("(prefers-reduced-motion: reduce)").matches) setEnabled(true);
    }}>
      {enabled ? <Cover className="text-accent group-hover/cover:text-white [&]:p-0">{children}</Cover> : children}
    </span>
  );
}

export function FeatureAccent({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);
  return (
    <div onPointerEnter={(event) => {
      if (event.pointerType === "mouse" && !matchMedia("(prefers-reduced-motion: reduce)").matches) setEnabled(true);
    }}>
      {enabled ? <CometCard rotateDepth={2} translateDepth={1}>{children}</CometCard> : children}
    </div>
  );
}
