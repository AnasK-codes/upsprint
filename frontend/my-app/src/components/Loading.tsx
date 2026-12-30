import { BoardSkeleton } from "@/components/LeaderboardTable";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="px-4 pb-12 pt-7 sm:px-6 sm:pt-10">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-6">
        <div className="grid gap-3">
          <Skeleton className="h-6 w-40 rounded-full" />
          <Skeleton className="h-12 w-72 max-w-full" />
          <Skeleton className="h-5 w-96 max-w-full rounded-full" />
        </div>
        <Skeleton className="h-11 w-96 max-w-full rounded-full" />
        <BoardSkeleton />
      </div>
    </div>
  );
}
