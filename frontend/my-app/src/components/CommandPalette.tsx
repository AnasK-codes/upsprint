"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { RowsSkeleton } from "./skeletons";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

const CommandResults = dynamic(() => import("./CommandResults").then((module) => module.CommandResults), {
  loading: () => <RowsSkeleton label="Loading search" className="p-3" />,
});

export function CommandPalette({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const returnFocus = useRef<HTMLElement | null>(null);

  function show() {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpen(true);
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || (!event.metaKey && !event.ctrlKey) || event.altKey || event.repeat) return;
      if (!open && document.querySelector('[role="dialog"][aria-modal="true"], [data-slot="dialog-content"][data-state="open"]')) return;
      event.preventDefault();
      if (open) setOpen(false);
      else show();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <div className="relative">
        <Button type="button" size="icon" variant="ghost" aria-label="Search UpSprint"
          aria-keyshortcuts="Control+k Meta+k" onClick={show}
          className="lg:w-auto lg:gap-2 lg:border lg:border-white/60 lg:bg-cream/60 lg:px-3 lg:pr-24">
          <Search aria-hidden />
          <span className="hidden lg:inline">Search</span>
        </Button>
        <kbd aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 text-xs text-muted lg:inline">⌘ / Ctrl K</kbd>
      </div>
      <DialogContent showCloseButton={false} className="gap-0 overflow-hidden solar-panel p-0 sm:max-w-xl"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocus.current?.focus();
        }}>
        <DialogTitle className="sr-only">Command menu</DialogTitle>
        <DialogDescription className="sr-only">Jump to a page, find a coder, or filter the leaderboard.</DialogDescription>
        {open && <CommandResults signedIn={signedIn} close={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}
