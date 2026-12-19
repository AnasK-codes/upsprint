"use client";

import { motion, useScroll, useSpring } from "framer-motion";

/** Hairline at the top of the page showing how far the visitor has read. */
export function ScrollMeter() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  return <motion.div aria-hidden style={{ scaleX }} className="fixed inset-x-0 top-0 z-50 h-[3px] origin-left bg-ink" />;
}
