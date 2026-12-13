import Image from "next/image";
import { Skeleton } from "./ui/skeleton";

export default function BrandedLoader() {
  return (
    <div role="status" className="mx-auto flex w-52 flex-col items-center gap-4 text-center text-ink">
      <Image src="/icon-circle.png" alt="" width={44} height={44} />
      <span className="text-sm font-medium">Signing you in…</span>
      <Skeleton className="h-1.5 w-28" />
    </div>
  );
}
