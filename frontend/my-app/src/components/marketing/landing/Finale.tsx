"use client";

import { useRef } from "react";
import Image from "next/image";
import { motion, useScroll, useTransform } from "framer-motion";
import { useMedia } from "@/hooks/useMedia";
import { CtaActions } from "./CtaActions";
import { LandingFooter } from "./LandingFooter";

/** One full screen to end on: the call to action and footer share a dark stage. */
export function Finale() {
  const section = useRef<HTMLElement>(null);
  const still = useMedia("(prefers-reduced-motion: reduce)");
  const { scrollYProgress } = useScroll({ target: section, offset: ["start end", "end end"] });
  const enter = useTransform(() => scrollYProgress.get());
  const scale = useTransform(enter, [0, 1], [0.75, 1]);
  const up = useTransform(enter, [0, 1], [160, 0]);
  const down = useTransform(enter, [0, 1], [-160, 0]);
  const spin = useTransform(enter, [0, 1], [-35, 0]);
  const art = "h-auto w-20 select-none drop-shadow-[0_28px_22px_rgb(0_0_0/0.5)] sm:w-28 lg:w-40";
  return (
    <section ref={section} aria-labelledby="cta-title" className="relative flex min-h-dvh flex-col overflow-hidden rounded-t-[2rem] bg-[#2b0f15] sm:rounded-t-[3.5rem]">
      <span aria-hidden className="pointer-events-none absolute bottom-[-30%] left-1/2 h-[70%] w-[90%] -translate-x-1/2 rounded-full bg-[#f97316]/30 blur-[100px] will-change-transform" />
      <div className="relative flex flex-1 flex-col items-center justify-center gap-5 px-4 py-14 text-center">
        <motion.h2 id="cta-title" style={{ scale: still ? 1 : scale }}
          className="font-display text-[min(13vw,22vh)] leading-[0.9] font-extrabold tracking-[-0.05em] whitespace-nowrap text-[#fff4e2] max-sm:whitespace-normal max-sm:text-[5rem]">
          Your move<span className="text-[#f9a825]">.</span>
        </motion.h2>
        <p className="max-w-lg text-base font-medium text-pretty text-[#fff4e2]/80 sm:text-lg">Link your handles, verify they’re yours, and invite your study group. It’s free.</p>
        <CtaActions tone="dark" />
        <motion.div aria-hidden style={{ y: still ? 0 : up, rotate: still ? 0 : spin }} className="pointer-events-none absolute top-[8%] left-[4%]">
          <Image src="/art/blob.webp" alt="" width={360} height={328} sizes="200px" draggable={false} className={art} />
        </motion.div>
        <motion.div aria-hidden style={{ y: still ? 0 : down }} className="pointer-events-none absolute right-[4%] bottom-[4%]">
          <Image src="/art/wedge.webp" alt="" width={440} height={327} sizes="220px" draggable={false} className={art} />
        </motion.div>
      </div>
      <LandingFooter />
    </section>
  );
}
