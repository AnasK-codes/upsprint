import type { ComponentProps } from "react";
import { cn } from "@/utils/cn";

export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return <div aria-hidden="true" className={cn("rounded-control bg-hover motion-safe:animate-pulse", className)} {...props} />;
}
