import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export function AppBackground({ children, className, variant = "app" }: {
  children: ReactNode;
  className?: string;
  variant?: "hero" | "app" | "minimal";
}) {
  return <div className={cn("app-background w-full", className)} data-variant={variant}>{children}</div>;
}
