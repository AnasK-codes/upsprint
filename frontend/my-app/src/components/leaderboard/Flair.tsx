"use client";

import { useEffect, useId, useRef } from "react";
import { Confetti, type ConfettiRef } from "@/components/ui/confetti";
import { useMedia } from "@/hooks/useMedia";

/** `true` only after hydration and when the reader hasn't asked for reduced motion. */
export function useAnimate() {
  return useMedia("(prefers-reduced-motion: no-preference)");
}

const colors = ["#ffd45a", "#f9a825", "#e2561b", "#477be8", "#1f9d61", "#d6336c"];

/** Two cannons from the screen edges and a shower of stars, once, when the podium appears. */
export function PodiumConfetti() {
  const confetti = useRef<ConfettiRef>(null);
  useEffect(() => {
    const cannons = setTimeout(() => {
      const shared = { particleCount: 70, spread: 62, startVelocity: 52, ticks: 220, colors };
      confetti.current?.fire({ ...shared, angle: 60, origin: { x: 0, y: 0.75 } });
      confetti.current?.fire({ ...shared, angle: 120, origin: { x: 1, y: 0.75 } });
    }, 550);
    const stars = setTimeout(() => confetti.current?.fire({
      particleCount: 28, spread: 100, startVelocity: 26, gravity: 0.7, shapes: ["star"], colors: ["#ffd45a", "#f9a825", "#fff3c4"], origin: { x: 0.5, y: 0.55 },
    }), 950);
    return () => {
      clearTimeout(cannons);
      clearTimeout(stars);
    };
  }, []);
  return <Confetti ref={confetti} className="pointer-events-none fixed inset-0 z-50 size-full" />;
}

const sparkle = "M0-5 1.3-1.3 5 0 1.3 1.3 0 5-1.3 1.3-5 0-1.3-1.3Z";

/** A jewelled gold crown for first place. */
export function RoyalCrown({ className }: { className?: string }) {
  const id = useId();
  const gold = `url(#${id}-gold)`;
  return (
    <svg viewBox="0 0 96 76" role="img" aria-label="Top coder" className={className}>
      <defs>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2b0" /><stop offset="0.4" stopColor="#ffc52e" />
          <stop offset="0.7" stopColor="#f29a05" /><stop offset="1" stopColor="#ffd966" />
        </linearGradient>
      </defs>
      <path d="M14 56 8 22l21 15 19-27 19 27 21-15-6 34Z" fill={gold} stroke="#b86b00" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M48 17 34 38l6 14h16l6-14Z" fill="#fff" opacity="0.22" />
      {[[8, 20, 5.5], [48, 9, 6.5], [88, 20, 5.5]].map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r} fill={gold} stroke="#b86b00" strokeWidth="2" />)}
      <rect x="13" y="54" width="70" height="14" rx="6" fill={gold} stroke="#b86b00" strokeWidth="2.5" />
      <path d="M48 31 55 41 48 51 41 41Z" fill="#e0314b" stroke="#8d1226" strokeWidth="1.5" />
      <circle cx="30" cy="61" r="4" fill="#477be8" /><circle cx="48" cy="61" r="4.5" fill="#e0314b" /><circle cx="66" cy="61" r="4" fill="#1f9d61" />
      <path d="M19 33 16 29M46.500 40l2-4" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
      {[[2, 46], [93, 42], [66, 8]].map(([x, y], i) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path d={sparkle} fill="#fffbe8" style={{ animationDelay: `${i * 0.6}s` }} className="motion-safe:animate-[twinkle_1.8s_ease-in-out_infinite]" />
        </g>
      ))}
    </svg>
  );
}
