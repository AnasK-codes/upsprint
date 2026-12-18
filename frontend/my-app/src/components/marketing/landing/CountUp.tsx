"use client";

import { useRef } from "react";
import NumberFlow from "@number-flow/react";
import { useInView, useReducedMotion } from "framer-motion";

/** Animates from 0 to `value` once scrolled into view. Renders the final value straight away with reduced motion. */
export function CountUp({ value, suffix, decimals = 0, className }: { value: number; suffix?: string; decimals?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduce = useReducedMotion();
  const shown = reduce || inView ? value : 0;
  return (
    <span ref={ref} className={className}>
      <NumberFlow value={shown} suffix={suffix} format={{ minimumFractionDigits: decimals, maximumFractionDigits: decimals }} />
    </span>
  );
}
