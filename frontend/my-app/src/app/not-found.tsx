import Image from "next/image";
import Link from "next/link";
import { ArrowRight, House } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { BoltMark } from "@/components/marketing/landing/icons";
import { cn } from "@/utils/cn";

export const metadata = { title: "Page not found | UpSprint" };

export default function NotFound() {
  // AppFrame renders this route without the app navigation, as in the design.
  return (
    <div className="solar-canvas flex min-h-dvh flex-col">
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 py-6 sm:px-10 sm:py-8">
        <Link href="/" className="flex w-fit items-center gap-2.5 rounded-full font-display text-xl font-bold tracking-tight text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
          <BoltMark size={44} /> UpSprint
        </Link>

        <div className="flex flex-1 flex-col items-center justify-center gap-6 py-8 text-center">
          <div className="relative w-[min(90vw,40rem)]">
            <span aria-hidden className="pointer-events-none absolute -bottom-3 left-1/2 h-10 w-[92%] -translate-x-1/2 rounded-[50%] bg-[rgb(124_45_8/0.42)] blur-xl" />
            <span aria-hidden className="pointer-events-none absolute -bottom-1 left-1/2 h-5 w-[70%] -translate-x-1/2 rounded-[50%] bg-[rgb(100_36_6/0.38)] blur-md" />
            <Image src="/art/not-found.webp" alt="" width={1100} height={620} sizes="(min-width: 768px) 640px, 90vw" priority draggable={false}
              className="relative h-auto w-full select-none drop-shadow-[0_18px_16px_rgb(124_45_8/0.35)] motion-safe:animate-[auth-float_7s_ease-in-out_infinite]" />
          </div>
          <div className="grid gap-3">
            <h1 className="text-5xl font-extrabold tracking-tight text-ink sm:text-6xl">Page Not Found!</h1>
            <p className="mx-auto max-w-md text-lg leading-relaxed text-ink/80">
              The page you’re looking for seems to have wandered off to another universe.
            </p>
          </div>
          <Link href="/" className={cn(buttonVariants({ size: "default" }), "h-14 gap-3 px-8 text-base")}>
            <House aria-hidden /> Go Back Home <ArrowRight aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
