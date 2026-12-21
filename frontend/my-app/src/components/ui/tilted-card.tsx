"use client";

import { type PointerEvent, type ReactNode } from "react";
import { motion, useMotionTemplate, useMotionValue, useSpring } from "framer-motion";
import { useMedia } from "@/hooks/useMedia";
import { cn } from "@/utils/cn";

const spring = { stiffness: 180, damping: 18, mass: 0.6 };

/**
 * Compact take on React Bits' "Tilted Card" for cards with real content: tilts toward the mouse with a
 * moving glare. Touch and reduced-motion readers get a still card.
 */
export function TiltedCard({ children, className, amplitude = 9, scale = 1.04 }: {
  children: ReactNode; className?: string; amplitude?: number; scale?: number;
}) {
  const allowed = useMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  const rotateX = useSpring(0, spring);
  const rotateY = useSpring(0, spring);
  const zoom = useSpring(1, spring);
  const glare = useSpring(0, spring);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);
  const shine = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, rgb(255 255 255 / 55%), transparent 58%)`;

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!allowed) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    rotateX.set((0.5 - y) * amplitude * 2);
    rotateY.set((x - 0.5) * amplitude * 2);
    zoom.set(scale);
    glare.set(1);
    glareX.set(x * 100);
    glareY.set(y * 100);
  }
  function leave() {
    rotateX.set(0);
    rotateY.set(0);
    zoom.set(1);
    glare.set(0);
  }

  return (
    <div onPointerMove={move} onPointerLeave={leave} className={cn("[perspective:800px]", className)}>
      <motion.div className="relative h-full [transform-style:preserve-3d]" style={{ rotateX, rotateY, scale: zoom }}>
        {children}
        <motion.span aria-hidden className="pointer-events-none absolute inset-0 rounded-panel mix-blend-soft-light" style={{ background: shine, opacity: glare }} />
      </motion.div>
    </div>
  );
}
