"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartNoAxesColumn, ChevronDown, LogOut, Menu, UserRound, UsersRound } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import type { UserProfile } from "@/services/api";
import { cn } from "@/utils/cn";
import { CommandPalette } from "./CommandPalette";
import { CoderAvatar } from "./CoderAvatar";
import { SlidingPill } from "./ui/sliding-pill";
import { NotificationBell } from "./NotificationBell";
import { BoltMark } from "./marketing/landing/icons";
import { Button, buttonVariants } from "./ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "./ui/dropdown-menu";

const marketingLinks = [{ href: "/", text: "Home" }, { href: "/leaderboard", text: "Leaderboard" }, { href: "/contests", text: "Contests" }];
const appLinks = [...marketingLinks, { href: "/dashboard", text: "Dashboard" }, { href: "/profile", text: "Profile" }];
function AccountMenu({ user, logout }: { user: UserProfile; logout: () => Promise<void> }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" aria-label="Account menu" className="gap-1.5 pr-2 pl-1">
          <CoderAvatar name={user.name || user.email} url={user.avatarUrl} />
          <ChevronDown className="size-3 text-muted" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate">{user.name || user.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/dashboard"><ChartNoAxesColumn />Dashboard</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/profile"><UserRound />My profile</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/leaderboard?tab=groups"><UsersRound />My groups</Link></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void logout()}><LogOut />Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function activeRoute(pathname: string, href: string) {
  return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
}

export default function Navbar() {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const primaryLinks = user ? appLinks : marketingLinks;
  const drawerLinks = user ? [...primaryLinks, { href: "/leaderboard?tab=groups", text: "My groups" }] : primaryLinks;

  if (pathname === "/") return null; // the landing page renders its own navigation

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4">
      <div className="solar-panel mx-auto flex h-14 w-full max-w-6xl items-center gap-3 !rounded-full px-3 pr-2 sm:gap-6 sm:pl-5">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-full font-display text-lg font-bold tracking-tight text-ink focus-visible:outline-2 focus-visible:outline-accent">
          <BoltMark />
          UpSprint
        </Link>
        <nav aria-label={user ? "App navigation" : "Main navigation"} className="relative hidden h-full items-center gap-1 lg:flex">
          <SlidingPill className="rounded-full bg-accent" />
          {primaryLinks.map(({ href, text }) => (
            <Link key={href} href={href} aria-current={activeRoute(pathname, href) ? "page" : undefined}
              className="flex items-center rounded-full px-3.5 py-1.5 text-sm font-semibold text-muted transition-colors hover:bg-cream/70 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent aria-[current=page]:bg-accent aria-[current=page]:text-on-accent">
              {text}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-2">
          <CommandPalette signedIn={Boolean(user)} />
          {user && <NotificationBell />}
          <div className="hidden min-w-14 items-center justify-end gap-2 lg:flex" aria-busy={loading}>
            {user ? <AccountMenu user={user} logout={logout} /> : !loading && (
              <>
                <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>Sign in</Link>
                <Link href="/signup" className={buttonVariants({ size: "sm" })}>Get started</Link>
              </>
            )}
          </div>
          <div className="lg:hidden">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Open navigation menu"><Menu aria-hidden /></Button>
              </DialogTrigger>
              <DialogContent className="top-0 right-0 left-auto h-dvh max-h-dvh w-[min(22rem,calc(100vw-2rem))] max-w-none translate-x-0 translate-y-0 content-start gap-5 overflow-y-auto rounded-none border-y-0 border-r-0 border-line bg-surface px-5 py-6 pt-[max(1.5rem,env(safe-area-inset-top))]">
                <DialogTitle>{user ? "Your workspace" : "UpSprint"}</DialogTitle>
                <DialogDescription className="sr-only">Navigate UpSprint.</DialogDescription>
                {user && <p className="flex min-w-0 items-center gap-3 text-sm text-ink"><CoderAvatar name={user.name || user.email} url={user.avatarUrl} /><span className="truncate">{user.name || user.email}</span></p>}
                <nav aria-label="Mobile navigation" className="grid gap-1">
                  {drawerLinks.map(({ href, text }) => (
                    <DialogClose key={href} asChild>
                      <Link href={href} aria-current={activeRoute(pathname, href) ? "page" : undefined}
                        className={cn(buttonVariants({ variant: "ghost" }), "min-h-11 justify-start text-muted aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent")}>
                        {text}
                      </Link>
                    </DialogClose>
                  ))}
                </nav>
                <div className="grid gap-2 border-t border-line pt-4">
                  {user ? (
                    <DialogClose asChild>
                      <Button variant="outline" className="justify-start" onClick={() => void logout()}>Sign out</Button>
                    </DialogClose>
                  ) : !loading && (
                    <>
                      <DialogClose asChild><Link href="/login" className={buttonVariants({ variant: "outline" })}>Sign in</Link></DialogClose>
                      <DialogClose asChild><Link href="/signup" className={buttonVariants()}>Get started</Link></DialogClose>
                    </>
                  )}
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>
    </header>
  );
}
