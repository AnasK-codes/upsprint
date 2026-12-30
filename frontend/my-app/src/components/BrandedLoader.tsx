import Image from "next/image";
import { Skeleton } from "./ui/skeleton";

export default function BrandedLoader() {
  return (
    <div role="status" className="solar-panel mx-auto flex w-60 flex-col items-center gap-4 p-7 text-center text-ink">
      <span className="relative grid size-20 place-items-center">
        <span aria-hidden className="absolute inset-0 rounded-full border-[3px] border-[#f97316]/20 border-t-[#e2561b] md:motion-safe:animate-spin" />
        <Image src="/logo.png" alt="" width={44} height={44} />
      </span>
      <span className="text-sm font-semibold">Signing you in…</span>
      <Skeleton className="h-1.5 w-28 rounded-full" />
    </div>
  );
}
