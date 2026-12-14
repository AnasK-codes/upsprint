"use client";

import { useRef, useState, type ReactElement } from "react";
import { AlertDialog } from "radix-ui";
import { Button } from "@/components/ui/button";

export function ConfirmAction({ trigger, title, description, actionLabel, onConfirm, onRestoreFocus }: {
  trigger: ReactElement;
  title: string;
  description: string;
  actionLabel: string;
  onConfirm: () => Promise<void>;
  onRestoreFocus?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const succeeded = useRef(false);

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      await onConfirm();
      succeeded.current = true;
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t complete this action. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => {
      if (busy) return;
      setError("");
      if (next) succeeded.current = false;
      setOpen(next);
    }}>
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-overlay" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 z-50 grid w-[calc(100%-2rem)] max-w-md -translate-1/2 gap-4 rounded-panel border border-line bg-surface p-5 shadow-float"
          onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }}
          onCloseAutoFocus={(event) => {
            if (!succeeded.current || !onRestoreFocus) return;
            event.preventDefault();
            requestAnimationFrame(onRestoreFocus);
          }}>
          <AlertDialog.Title className="text-lg font-semibold text-ink">{title}</AlertDialog.Title>
          <AlertDialog.Description className="text-sm text-muted">{description}</AlertDialog.Description>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel asChild><Button variant="outline" disabled={busy}>Cancel</Button></AlertDialog.Cancel>
            <Button variant="destructive" disabled={busy} onClick={() => void confirm()}>{busy ? "Working…" : actionLabel}</Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
