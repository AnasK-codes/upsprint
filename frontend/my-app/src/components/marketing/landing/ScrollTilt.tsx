"use client";

import type { PointerEvent, ReactNode } from "react";
import { motion, useMotionValue, useScroll, useSpring, useTransform } from "framer-motion";
import { useMedia } from "@/hooks/useMedia";

const spring = { stiffness: 110, damping: 22, restDelta: 0.001 };

/** The product preview starts tipped back, settles flat on scroll and leans toward a mouse pointer. */
export function ScrollTilt({ children }: { children: ReactNode }) {
  const reduce = useMedia("(prefers-reduced-motion: reduce)");
  const { scrollY } = useScroll();
  const tipped = useTransform(() => Math.max(0, 1 - scrollY.get() / 320));
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const rotateX = useSpring(useTransform(() => tipped.get() * 14 - pointerY.get() * 4), spring);
  const rotateY = useSpring(useTransform(() => pointerX.get() * 5), spring);
  const scale = useTransform(() => 1 - tipped.get() * 0.04);

  function lean(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    pointerX.set((event.clientX - box.left) / box.width - 0.5);
    pointerY.set((event.clientY - box.top) / box.height - 0.5);
  }

  return (
    <div className="[perspective:1400px]" onPointerMove={lean} onPointerLeave={() => { pointerX.set(0); pointerY.set(0); }}>
      <motion.div style={reduce ? { rotateX: 0, rotateY: 0, scale: 1 } : { rotateX, rotateY, scale }}>{children}</motion.div>
    </div>
  );
}
