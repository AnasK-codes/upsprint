import type { ReactNode } from "react";
import Link from "next/link";
import { BoltMark } from "@/components/marketing/landing/icons";

/** The centred card shared by the password reset pages. */
export function AuthCard({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10">
      <section aria-labelledby="auth-title" className="solar-panel auth-preview relative w-full max-w-[26rem] !rounded-[2rem] px-6 py-8 sm:px-9 sm:py-10">
        <Link href="/" className="mx-auto flex w-fit items-center gap-2.5 rounded-full font-display text-2xl font-bold tracking-tight text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
          <BoltMark size={44} /> UpSprint
        </Link>
        <h1 id="auth-title" className="mt-6 text-center text-3xl font-bold tracking-tight text-ink">{title}</h1>
        <p className="mt-2 text-center text-base text-ink/80">{intro}</p>
        {children}
        <p className="mt-6 text-center text-sm">
          <Link href="/login" className="font-semibold text-ink underline-offset-4 hover:underline">Back to sign in</Link>
        </p>
      </section>
    </div>
  );
}
