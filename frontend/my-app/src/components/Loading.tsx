import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" className="mx-auto grid max-w-6xl gap-3 px-gutter py-8 sm:px-6">
      <p className="text-sm font-medium text-muted">Loading rankings…</p>
      {[1, 2, 3].map((row) => <Skeleton key={row} className="h-12 rounded-control" />)}
    </div>
  );
}
