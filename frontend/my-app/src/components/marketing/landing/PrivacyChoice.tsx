"use client";

import { useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Eye, EyeOff, Globe, Users } from "lucide-react";
import { BlurFade } from "@/components/ui/blur-fade";
import { cn } from "@/utils/cn";

const options = [
  { id: "public", label: "Public and groups", text: "You appear on public leaderboards and in your groups.", Icon: Globe },
  { id: "groups", label: "Groups only", text: "Only your groups see your ranking. You’re hidden from public leaderboards, search and your public profile.", Icon: Users },
] as const;

const line = "h-2.5 rounded-full bg-ink/10";

/** Small mock screens, one for each place your ranking can show up. */
const places = [
  {
    name: "Your study groups", always: true,
    mock: (
      <>
        {["1", "2", "3"].map((rank) => (
          <div key={rank} className={cn("flex items-center gap-2 rounded-lg px-2 py-1", rank === "2" && "bg-[#fbe3b4]")}>
            <span className="text-[0.6875rem] font-bold text-ink">{rank}</span>
            <span className="size-4 rounded-full bg-ink/15" />
            {rank === "2" ? <span className="text-[0.6875rem] font-bold text-ink">You</span> : <span className={cn(line, "w-14")} />}
            <span className={cn(line, "ml-auto w-8")} />
          </div>
        ))}
      </>
    ),
  },
  {
    name: "Public leaderboards", always: false,
    mock: (
      <div className="flex h-full items-end justify-center gap-2">
        {[["h-10", "2"], ["h-16", "You"], ["h-7", "3"]].map(([height, label]) => (
          <span key={label} className={cn("flex w-8 items-start sm:w-12 justify-center rounded-t-lg pt-1.5 text-[0.6875rem] font-bold text-ink", height, label === "You" ? "bg-[#f9a825]" : "bg-ink/10")}>{label}</span>
        ))}
      </div>
    ),
  },
  {
    name: "Coder search", always: false,
    mock: (
      <div className="grid gap-2">
        <div className="rounded-full border border-ink/15 px-3 py-1 text-[0.6875rem] font-semibold text-muted">you…</div>
        <div className="flex items-center gap-2 px-1"><span className="size-6 rounded-full bg-solar/40" /><span className="text-[0.6875rem] font-bold text-ink">your-handle</span></div>
      </div>
    ),
  },
  {
    name: "Your public profile", always: false,
    mock: (
      <div className="grid justify-items-center gap-1.5">
        <span className="size-9 rounded-full bg-solar/40" />
        <span className="text-[0.6875rem] font-bold text-ink">your-handle</span>
        <span className={cn(line, "w-24")} />
      </div>
    ),
  },
];

/** Mirrors the two visibility settings in Profile, so visitors can try the difference. */
export function PrivacyChoice() {
  const [choice, setChoice] = useState<(typeof options)[number]["id"]>("groups");
  const current = options.find((option) => option.id === choice)!;
  return (
    <section aria-labelledby="privacy-title" className="mx-auto w-full max-w-6xl px-3 py-16 sm:px-6">
      <BlurFade inView>
        <div className="relative grid items-center gap-10 overflow-hidden rounded-[2rem] bg-[#2b0f15] p-6 shadow-[0_50px_80px_-40px_rgb(43_15_21/0.8)] sm:rounded-[2.75rem] sm:p-12 lg:grid-cols-2">
          <span aria-hidden className="pointer-events-none absolute -top-40 -left-40 size-[28rem] rounded-full bg-[#f97316]/25 blur-3xl will-change-transform" />
          <div className="relative grid justify-items-start gap-6">
            <Image src="/art/lock-shield.webp" alt="" width={640} height={571} sizes="130px" draggable={false} className="h-auto w-28 -rotate-6 select-none drop-shadow-[0_16px_20px_rgb(0_0_0/0.5)]" />
            <h2 id="privacy-title" className="font-display text-[2.25rem] leading-[1.02] font-extrabold tracking-[-0.03em] text-balance text-[#fff4e2] sm:text-[3.25rem]">
              Compete openly, or only with your circle.
            </h2>
            <fieldset className="flex w-full max-w-md rounded-full bg-white/10 p-1.5">
              <legend className="sr-only">Preview a visibility setting</legend>
              {options.map(({ id, label, Icon }) => (
                <label key={id} className="relative flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-3 py-3 text-xs font-bold whitespace-nowrap has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#f9a825] sm:text-sm">
                  <input type="radio" name="preview-visibility" className="sr-only" checked={choice === id} onChange={() => setChoice(id)} />
                  {choice === id && <motion.span layoutId="visibility-pill" className="absolute inset-0 rounded-full bg-[#fff4e2]" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
                  <span className={cn("relative flex items-center gap-2 transition-colors", choice === id ? "text-[#2b0f15]" : "text-[#fff4e2]")}><Icon className="size-4" aria-hidden />{label}</span>
                </label>
              ))}
            </fieldset>
            <p aria-live="polite" className="min-h-[4.5rem] max-w-md text-base font-medium text-[#fff4e2]/80">{current.text}</p>
          </div>
          <ul className="relative grid list-none grid-cols-2 gap-3 sm:gap-4">
            {places.map((place) => {
              const visible = place.always || choice === "public";
              return (
                <li key={place.name} className={cn("grid grid-cols-1 gap-3 rounded-3xl p-3 ring-1 transition-colors duration-500 sm:p-4", visible ? "bg-[#fff4e2] ring-[#fff4e2]" : "bg-white/[0.06] ring-white/15")}>
                  <div className="relative h-28">
                    <div aria-hidden className={cn("h-full content-center transition-[filter,opacity] duration-500", !visible && "opacity-30 blur-[6px]")}>{place.mock}</div>
                    {!visible && <span className="absolute inset-0 m-auto flex size-11 items-center justify-center rounded-full bg-[#fff4e2] text-[#2b0f15] shadow-lg"><EyeOff className="size-5" aria-hidden /></span>}
                  </div>
                  <div className="grid gap-0.5">
                    <span className={cn("text-xs font-bold sm:text-sm", visible ? "text-ink" : "text-[#fff4e2]")}>{place.name}</span>
                    <span className={cn("flex items-center gap-1 text-xs font-semibold", visible ? "text-success" : "text-[#fff4e2]/70")}>
                      {visible ? <Eye className="size-3.5" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />}{visible ? "Visible" : "Hidden"}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </BlurFade>
    </section>
  );
}
