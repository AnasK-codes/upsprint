"use client";

import type { CSSProperties, ReactNode } from "react";
import { Toaster, toast as notify } from "sonner";

type ToastType = "success" | "error" | "info";
type ToastOptions = { title?: string; description: string; type?: ToastType; duration?: number };

function toast({ title, description, type = "info", duration }: ToastOptions) {
  return notify[type](title ?? description, { description: title ? description : undefined, duration });
}

const actions = {
  toast,
  success: (description: string) => toast({ description, type: "success" }),
  error: (description: string) => toast({ description, type: "error" }),
  info: (description: string) => toast({ description, type: "info" }),
};

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Toaster
        theme="light"
        position="bottom-right"
        closeButton
        style={{
          "--normal-bg": "var(--card-bg)",
          "--normal-text": "var(--foreground)",
          "--normal-border": "var(--card-border)",
          "--border-radius": "var(--radius-control)",
          "--success-text": "var(--success)",
          "--error-text": "var(--danger)",
        } as CSSProperties}
      />
    </>
  );
}

export function useToast() {
  return actions;
}
