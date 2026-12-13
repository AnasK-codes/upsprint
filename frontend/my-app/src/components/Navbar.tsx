"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, LogOut, Menu, Monitor, Moon, Sun, UserRound } from "lucide-react";
import { DropdownMenu as MenuPrimitive } from "radix-ui";
import { useAuth } from "@/hooks/useAuth";
import { setTheme, useTheme, type Theme } from "@/hooks/useTheme";
import type { UserProfile } from "@/services/api";
import { cn } from "@/utils/cn";
import { CommandPalette } from "./CommandPalette";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Button, buttonVariants } from "./ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "./ui/dropdown-menu";

const marketingLinks = [{ href: "/", text: "Home" }, { href: "/leaderboard", text: "Leaderboard" }];
const appLinks = [...marketingLinks, { href: "/profile", text: "Profile" }];
const themeOptions = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

function ThemeMenu() {
  const theme = useTheme();
  const Icon = themeOptions.find(({ value }) => theme === value)?.icon ?? Monitor;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Change color theme">
          <Icon aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Appearance</DropdownMenuLabel>
        <MenuPrimitive.RadioGroup value={theme} onValueChange={(value) => setTheme(value as Theme)}>
          {themeOptions.map(({ value, label, icon: ThemeIcon }) => (
            <MenuPrimitive.RadioItem key={value} value={value}
              className="flex cursor-default items-center gap-2 rounded-control px-2 py-2 text-sm outline-none data-[highlighted]:bg-hover data-[state=checked]:font-semibold">
              <ThemeIcon className="size-4" aria-hidden />
              {label}
              <MenuPrimitive.ItemIndicator className="ml-auto size-1.5 rounded-full bg-accent" />
            </MenuPrimitive.RadioItem>
          ))}
        </MenuPrimitive.RadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AccountAvatar({ user }: { user: UserProfile }) {
  const initials = (user.name || user.email).trim().split(/\s+/).slice(0, 2)
    .map((part) => part[0]?.toUpperCase()).join("");
  return (
    <Avatar className="size-8">
      {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt="" />}
      <AvatarFallback className="bg-accent-soft font-semibold text-accent">{initials || "U"}</AvatarFallback>
    </Avatar>
  );
}

function AccountMenu({ user, logout }: { user: UserProfile; logout: () => Promise<void> }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" aria-label="Account menu" className="gap-1.5 pr-2 pl-1">
          <AccountAvatar user={user} />
          <ChevronDown className="size-3 text-muted" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate">{user.name || user.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/profile"><UserRound />My profile</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/leaderboard?tab=groups">My groups</Link></DropdownMenuItem>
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

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-4 px-gutter sm:gap-6 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 rounded-control text-xl font-semibold tracking-tight text-ink focus-visible:outline-2 focus-visible:outline-accent">
          <Image src="/icon-circle.png" alt="" width={29} height={29} className="rounded-full" />
          UpSprint
        </Link>
        <nav aria-label={user ? "App navigation" : "Main navigation"} className="hidden h-full items-center gap-4 sm:flex">
          {primaryLinks.map(({ href, text }) => (
            <Link key={href} href={href} aria-current={activeRoute(pathname, href) ? "page" : undefined}
              className="flex h-full items-center border-b-2 border-transparent px-1 pt-0.5 text-sm font-medium text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-accent aria-[current=page]:border-accent aria-[current=page]:text-ink">
              {text}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-2">
          <CommandPalette signedIn={Boolean(user)} />
          <ThemeMenu />
          <div className="hidden items-center gap-2 sm:flex" aria-busy={loading}>
            {user ? <AccountMenu user={user} logout={logout} /> : !loading && (
              <>
                <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>Sign in</Link>
                <Link href="/signup" className={buttonVariants({ size: "sm" })}>Get started</Link>
              </>
            )}
          </div>
          <div className="sm:hidden">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Open navigation menu"><Menu aria-hidden /></Button>
              </DialogTrigger>
              <DialogContent className="top-0 right-0 left-auto h-dvh max-h-dvh w-[min(22rem,calc(100vw-2rem))] max-w-none translate-x-0 translate-y-0 content-start gap-5 overflow-y-auto rounded-none border-y-0 border-r-0 border-line bg-surface px-5 py-6 pt-[max(1.5rem,env(safe-area-inset-top))]">
                <DialogTitle>{user ? "Your workspace" : "UpSprint"}</DialogTitle>
                <DialogDescription className="sr-only">Navigate UpSprint.</DialogDescription>
                {user && <p className="flex min-w-0 items-center gap-3 text-sm text-ink"><AccountAvatar user={user} /><span className="truncate">{user.name || user.email}</span></p>}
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
