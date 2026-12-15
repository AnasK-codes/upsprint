"use client";

import { useState, type FormEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { api, type CollegeInterest as Lead } from "@/services/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CollegeInterest() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    const data = new FormData(event.currentTarget);
    const fields = Object.fromEntries(data.entries()) as Lead;
    setStatus("sending");
    setError("");
    try {
      await api.submitCollegeInterest(fields);
      setStatus("done");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not submit your interest. Try again shortly.");
      setStatus("idle");
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (next) { setStatus("idle"); setError(""); }
      setOpen(next);
    }}>
      <DialogTrigger asChild>
        <Button variant="outline">Bring UpSprint to your college <ArrowUpRight aria-hidden /></Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto border-line bg-surface text-ink"
        onEscapeKeyDown={(event) => { if (status === "sending") event.preventDefault(); }}
        onInteractOutside={(event) => { if (status === "sending") event.preventDefault(); }}
        showCloseButton={status !== "sending"}>
        <DialogHeader>
          <DialogTitle>Bring UpSprint to your college</DialogTitle>
          <DialogDescription>Leave your email so we can follow up about your coding club.</DialogDescription>
        </DialogHeader>
        {status === "done" ? (
          <>
            <p role="status" className="rounded-control bg-success-soft p-3 text-sm text-success">Thanks. We’ve received your interest.</p>
            <DialogFooter><DialogClose asChild><Button>Done</Button></DialogClose></DialogFooter>
          </>
        ) : (
          <form onSubmit={submit} className="grid gap-4">
            <div className="grid gap-1.5"><Label htmlFor="lead-name">Your name</Label>
              <Input id="lead-name" autoComplete="name" name="name" required minLength={2} maxLength={100} /></div>
            <div className="grid gap-1.5"><Label htmlFor="lead-email">Email</Label>
              <Input id="lead-email" type="email" autoComplete="email" name="email" required maxLength={254} /></div>
            <div className="grid gap-1.5"><Label htmlFor="lead-college">College or university</Label>
              <Input id="lead-college" autoComplete="organization" name="college" required minLength={2} maxLength={160} /></div>
            <div className="grid gap-1.5"><Label htmlFor="lead-message">Anything we should know? (optional)</Label>
              <textarea id="lead-message" name="message" rows={3} maxLength={1000}
                className="w-full rounded-control border border-control-line bg-canvas px-3 py-2 text-base text-ink focus-visible:outline-2 focus-visible:outline-accent" /></div>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <DialogFooter><Button type="submit" disabled={status === "sending"}>{status === "sending" ? "Submitting…" : "Submit interest"}</Button></DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
