"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

export type DemoView = "leaderboard" | "coders" | "groups" | "insights" | "settings";

const ViewContext = createContext<{ view: DemoView; setView: (view: DemoView) => void } | null>(null);

/** Shared state so the nav toggle, hero pills and the app-window sidebar stay in sync. */
export function ViewProvider({ children }: { children: ReactNode }) {
  const [view, setView] = useState<DemoView>("leaderboard");
  const value = useMemo(() => ({ view, setView }), [view]);
  return <ViewContext.Provider value={value}>{children}</ViewContext.Provider>;
}

export function useDemoView() {
  const context = useContext(ViewContext);
  if (!context) throw new Error("useDemoView must be used inside ViewProvider");
  return context;
}
