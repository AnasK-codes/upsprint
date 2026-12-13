"use client";

import type { CSSProperties, ReactNode } from "react";
import { Toaster, toast as notify } from "sonner";
import { useTheme } from "./useTheme";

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
  const theme = useTheme();
  return (
    <>
      {children}
      <Toaster
        theme={theme}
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
