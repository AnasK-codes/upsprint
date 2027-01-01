"use client";

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";

/** Shown when a page crashes, in place of the framework's bare message. */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="grid min-h-[60dvh] place-items-center px-4 py-12 text-center">
      <div className="solar-panel grid max-w-md justify-items-center gap-4 p-8" role="alert">
        <h1 className="text-2xl font-bold text-ink">Something went wrong</h1>
        <p className="text-sm text-muted">This page hit an unexpected problem. Your data is safe.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={reset}>Try again</Button>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>Go home</Link>
        </div>
      </div>
    </div>
  );
}
