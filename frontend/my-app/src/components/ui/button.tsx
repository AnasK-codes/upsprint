import * as React from "react"
import { cn } from "@/utils/cn"
import { Slot } from "radix-ui"

const variants = {
  default: "bg-accent text-on-accent shadow-[0_6px_14px_rgb(55_14_19/22%)] hover:bg-accent-hover",
  outline: "border border-white/70 bg-cream-high/80 text-ink shadow-sm backdrop-blur-[3px] hover:bg-cream-high",
  ghost: "text-ink hover:bg-cream/70",
  secondary: "bg-cream/80 text-ink hover:bg-cream",
  destructive: "bg-danger-soft text-danger hover:underline",
};
const sizes = { default: "h-10 px-4", sm: "h-9 px-3", icon: "size-11" };

export function buttonVariants({
  variant = "default", size = "default", className,
}: { variant?: keyof typeof variants; size?: keyof typeof sizes; className?: string } = {}) {
  return cn("inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors duration-(--motion-fast) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0", variants[variant], sizes[size], className);
}

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  {
    variant?: keyof typeof variants
    size?: keyof typeof sizes
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      type={asChild ? undefined : "button"}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button }
