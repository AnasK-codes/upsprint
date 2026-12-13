import * as React from "react"
import { cn } from "@/utils/cn"
import { Slot } from "radix-ui"

const variants = {
  default: "bg-accent-soft text-accent",
  secondary: "bg-hover text-muted",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  destructive: "bg-danger-soft text-danger",
};
function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  { variant?: keyof typeof variants } & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn("inline-flex w-fit items-center gap-1 rounded-control px-2 py-1 text-label font-medium", variants[variant ?? "default"], className)}
      {...props}
    />
  )
}

export { Badge }
