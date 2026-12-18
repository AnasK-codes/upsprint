"use client";

import Link from "next/link";
import { ArrowRight, Menu } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { API_BASE } from "@/services/api";
import { buttonVariants } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/utils/cn";
import { BoltMark } from "./icons";
import { PillTabs } from "./pill-tabs";
import { useDemoView } from "./view-context";

const modes = [{ value: "solo", label: "Solo Coders" }, { value: "groups", label: "Study Groups" }] as const;
const pillLink = "inline-flex min-h-10 items-center gap-2 rounded-full border border-cream-high/60 bg-cream/65 px-4 text-xs font-semibold text-ink shadow-sm backdrop-blur-[3px] transition-colors duration-150 hover:bg-cream-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function LandingNav() {
  const { view, setView } = useDemoView();
  const { user, isAuthenticated, loading } = useAuth();
  const mode = view === "groups" ? "groups" : "solo";

  return (
    <header className="relative z-20 pt-6 pb-2">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
          <BoltMark />
          <span className="font-display text-lg font-bold tracking-tight text-ink">UpSprint</span>
        </Link>

        <div className="hidden sm:block">
          <PillTabs label="Audience" value={mode} items={[...modes]} onValueChange={(next) => setView(next === "groups" ? "groups" : "leaderboard")} />
        </div>

        <div className="flex items-center gap-2">
          <Link href={isAuthenticated ? "/leaderboard" : "/login"} className={cn(pillLink, "hidden sm:inline-flex")}>
            See live leaderboard <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Sheet>
            <SheetTrigger asChild>
              <button type="button" aria-label="Open navigation menu" className={cn(pillLink, "size-10 justify-center px-0 sm:hidden")}>
                <Menu className="size-5" aria-hidden />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[min(20rem,calc(100vw-2rem))] border-cream bg-cream-high p-0">
              <SheetHeader className="gap-1 p-6 pb-2">
                <SheetTitle className="font-display text-xl">UpSprint</SheetTitle>
                <SheetDescription className="text-muted">Track three platforms in one race.</SheetDescription>
              </SheetHeader>
              <nav aria-label="Mobile navigation" className="grid gap-2 px-6 pb-6">
                <SheetClose asChild><Link href={isAuthenticated ? "/leaderboard" : "/login"} className={cn(buttonVariants({ variant: "outline" }), "justify-start")}>Live leaderboard</Link></SheetClose>
                <SheetClose asChild><Link href="/leaderboard?tab=groups" className={cn(buttonVariants({ variant: "outline" }), "justify-start")}>Study groups</Link></SheetClose>
                {isAuthenticated ? (
                  <SheetClose asChild><Link href="/profile" className={buttonVariants()}>{user?.name ? `Open ${user.name.split(" ")[0]}'s profile` : "Open your profile"}</Link></SheetClose>
                ) : !loading && (
                  <>
                    <SheetClose asChild><Link href="/login" className={cn(buttonVariants({ variant: "outline" }), "justify-start")}>Sign in</Link></SheetClose>
                    <SheetClose asChild><a href={`${API_BASE}/auth/google`} className={buttonVariants()}>Start your free sprint</a></SheetClose>
                  </>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
