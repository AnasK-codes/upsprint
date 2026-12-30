import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/utils/cn";

/* Loading placeholders shaped like the content they stand in for, so pages do not jump when data arrives. */

const range = (length: number) => Array.from({ length }, (_, index) => index);

/** Avatar-and-two-lines rows: lists of people, notifications, groups and results. */
export function RowsSkeleton({ rows = 3, label, className }: { rows?: number; label: string; className?: string }) {
  return (
    <div role="status" aria-label={label} className={cn("grid gap-2", className)}>
      {range(rows).map((row) => (
        <div key={row} className="flex items-center gap-3 rounded-2xl border border-white/60 bg-cream-high/60 p-3" style={{ opacity: 1 - row * 0.12 }}>
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="grid flex-1 gap-2">
            <Skeleton className={cn("h-3.5 rounded-full", ["w-2/5", "w-1/2", "w-1/3"][row % 3])} />
            <Skeleton className={cn("h-3 rounded-full", ["w-3/5", "w-2/5", "w-1/2"][row % 3])} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Small tiles inside a card, such as badges and goals. */
export function TilesSkeleton({ label, tiles = 3 }: { label: string; tiles?: number }) {
  return (
    <div role="status" aria-label={label} className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
      {range(tiles).map((tile) => <Skeleton key={tile} className="h-20 rounded-2xl" />)}
    </div>
  );
}

/** A panel with the icon, title and body layout the app's cards share. */
export function CardSkeleton({ className, body = "h-28" }: { className?: string; body?: string }) {
  return (
    <div className={cn("solar-panel grid content-start gap-4 p-4 sm:p-6", className)}>
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 shrink-0 rounded-xl" />
        <div className="grid flex-1 gap-2">
          <Skeleton className="h-4 w-32 max-w-full rounded-full" />
          <Skeleton className="h-3 w-48 max-w-full rounded-full" />
        </div>
      </div>
      <Skeleton className={cn("rounded-2xl", body)} />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading progress" className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:gap-6">
      <div className="flex flex-wrap justify-between gap-3">
        <Skeleton className="h-11 w-80 max-w-full rounded-full" />
        <Skeleton className="h-9 w-64 max-w-full rounded-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-6 lg:gap-5">
        {range(3).map((tile) => (
          <div key={tile} className="solar-panel grid gap-3 p-4 sm:p-6 md:col-span-2">
            <Skeleton className="h-3.5 w-28 rounded-full" />
            <Skeleton className="h-9 w-20" />
            <Skeleton className="h-3 w-36 max-w-full rounded-full" />
          </div>
        ))}
        <CardSkeleton className="md:col-span-6" body="h-[22rem]" />
        <CardSkeleton className="md:col-span-4" body="h-40" />
        <CardSkeleton className="md:col-span-2" body="h-40" />
      </div>
    </div>
  );
}

/** Identity block beside a rank summary, then cards: your profile and public profiles. */
export function ProfileSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="grid gap-5">
      <div className="solar-panel grid gap-5 p-5 sm:p-7 md:grid-cols-[minmax(0,1fr)_minmax(15rem,0.6fr)]">
        <div className="grid content-start gap-4">
          <Skeleton className="size-16 rounded-full sm:size-20" />
          <Skeleton className="h-9 w-56 max-w-full" />
          <div className="flex flex-wrap gap-1.5">{range(3).map((chip) => <Skeleton key={chip} className="h-6 w-24 rounded-full" />)}</div>
        </div>
        <Skeleton className="h-48 rounded-2xl" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </div>
  );
}

export function ContestsSkeleton() {
  return (
    <div role="status" aria-label="Loading contests" className="grid gap-2.5">
      <Skeleton className="h-6 w-48 rounded-full" />
      {range(4).map((row) => (
        <div key={row} className="solar-panel flex flex-wrap items-center gap-3 p-4">
          <Skeleton className="size-7 shrink-0 rounded-full" />
          <div className="grid min-w-40 flex-1 gap-2">
            <Skeleton className="h-4 w-3/5 rounded-full" />
            <Skeleton className="h-3 w-2/5 rounded-full" />
          </div>
          <Skeleton className="h-8 w-36 rounded-full" />
        </div>
      ))}
    </div>
  );
}
