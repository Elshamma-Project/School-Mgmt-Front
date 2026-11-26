"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  THEME_COOKIE_NAME,
  THEME_STORAGE_KEY,
  type AppTheme,
} from "@/lib/theme/constants";

type ThemeState = {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
  toggleTheme: () => void;
};

function syncThemeCookie(theme: AppTheme) {
  if (typeof document === "undefined") return;
  document.cookie = `${THEME_COOKIE_NAME}=${theme}; path=/; Max-Age=31536000; SameSite=Lax`;
}

function applyThemeClass(theme: AppTheme) {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.style.colorScheme = theme;
  syncThemeCookie(theme);
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Transition fluide jour ↔ nuit quand le navigateur le permet. */
function withThemeTransition(apply: () => void) {
  if (typeof document === "undefined" || prefersReducedMotion()) {
    apply();
    return;
  }

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> };
  };

  if (typeof doc.startViewTransition === "function") {
    try {
      doc.startViewTransition(apply);
      return;
    } catch {
      // fallback ci-dessous
    }
  }

  apply();
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: "light",
      setTheme: (theme) => {
        withThemeTransition(() => {
          applyThemeClass(theme);
          set({ theme });
        });
      },
      toggleTheme: () => {
        const next: AppTheme = get().theme === "dark" ? "light" : "dark";
        withThemeTransition(() => {
          applyThemeClass(next);
          set({ theme: next });
        });
      },
    }),
    {
      name: THEME_STORAGE_KEY,
      skipHydration: true,
      partialize: (state) => ({ theme: state.theme }),
      onRehydrateStorage: () => (state) => {
        if (state?.theme) applyThemeClass(state.theme);
      },
    },
  ),
);
