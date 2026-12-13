"use client";

import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark" | "system";

import { themeKey as key, themeQuery as query, themeChangeEvent as changeEvent } from "@/utils/theme";

function getTheme(): Theme {
  const theme = document.documentElement.dataset.theme;
  return theme === "light" || theme === "dark" ? theme : "system";
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.classList.toggle("dark", theme === "dark" || (theme === "system" && matchMedia(query).matches));
}

function subscribe(listener: () => void) {
  const media = matchMedia(query);
  const onSystemChange = () => applyTheme(getTheme());
  const onStorage = (event: StorageEvent) => {
    if (event.key !== key && event.key !== null) return;
    applyTheme(event.newValue === "dark" || event.newValue === "light" ? event.newValue : "system");
    listener();
  };
  media.addEventListener("change", onSystemChange);
  window.addEventListener("storage", onStorage);
  window.addEventListener(changeEvent, listener);
  return () => {
    media.removeEventListener("change", onSystemChange);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changeEvent, listener);
  };
}

export function setTheme(theme: Theme) {
  applyTheme(theme);
  try { localStorage.setItem(key, theme); } catch {}
  window.dispatchEvent(new Event(changeEvent));
}

const serverTheme = () => "system" as const;
export function useTheme() {
  return useSyncExternalStore(subscribe, getTheme, serverTheme);
}
