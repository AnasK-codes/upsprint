"use client";

import { Copy } from "lucide-react";
import { useToast } from "@/hooks/useToast";

export function CopyCodeButton({ code }: { code: string }) {
  const { info } = useToast();
  return (
    <button type="button" aria-label={`Copy sample invite code ${code}`}
      onClick={() => { void navigator.clipboard?.writeText(code).catch(() => {}); info(`Copied the sample code ${code}. Create a group to get your own.`); }}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 font-mono text-xs font-semibold text-cream-high shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
      <span>{code}</span><Copy className="size-3.5" aria-hidden />
    </button>
  );
}
