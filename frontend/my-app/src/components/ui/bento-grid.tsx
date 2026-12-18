import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

/**
 * Bento grid from Aceternity UI, restyled with the UpSprint "Solar Tactile" tokens.
 * One column on mobile, three from `md`. Rows size to their content (at least 16rem tall) so cards
 * with forms or lists never clip.
 */
export const BentoGrid = ({ className, children }: { className?: string; children?: ReactNode }) => (
  <div className={cn("mx-auto grid max-w-7xl grid-cols-1 gap-4 md:auto-rows-[minmax(16rem,auto)] md:grid-cols-3", className)}>
    {children}
  </div>
);

export const BentoGridItem = ({ className, title, description, header, icon, titleFirst, labelledBy }: {
  className?: string;
  title?: ReactNode;
  description?: ReactNode;
  header?: ReactNode;
  icon?: ReactNode;
  /** Put the icon/title/description block above the header (used for lists and settings). */
  titleFirst?: boolean;
  labelledBy?: string;
}) => {
  const caption = (icon || title || description) && (
    <div className="transition duration-200 group-hover/bento:translate-x-1.5">
      {icon}
      {title && <div className="mt-2 mb-1 font-display text-lg font-bold text-ink">{title}</div>}
      {description && <div className="text-xs font-normal text-muted">{description}</div>}
    </div>
  );
  const Wrapper = labelledBy ? "section" : "div";
  return (
    <Wrapper aria-labelledby={labelledBy}
      className={cn(
        "group/bento row-span-1 flex min-w-0 flex-col justify-between gap-4 solar-panel p-5 transition duration-300 motion-safe:hover:-translate-y-0.5 hover:shadow-[0_34px_72px_rgb(120_53_15/28%),0_10px_26px_rgb(120_53_15/16%),inset_0_1px_0_rgb(255_255_255/85%)]",
        className,
      )}>
      {titleFirst && caption}
      {header}
      {!titleFirst && caption}
    </Wrapper>
  );
};
