"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils/cn";
import { useThemeStore } from "@/stores/theme-store";

type ThemeToggleProps = {
  className?: string;
  /** `onDark` = fond sombre ; `hero` = clair en jour / sombre en nuit (auth). */
  tone?: "default" | "onDark" | "hero";
};

/** Bascule clair / sombre — icône animée, transition de thème fluide. */
export function ThemeToggle({ className, tone = "default" }: ThemeToggleProps) {
  const t = useTranslations("common");
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const reduceMotion = useReducedMotion();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  const isDark = ready && theme === "dark";
  const label = isDark ? t("themeToLight") : t("themeToDark");

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={cn(
        "pressable relative inline-flex size-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-[var(--radius-sm)] transition-[background-color,box-shadow,color] duration-[var(--duration-normal)] ease-[var(--ease-emphasized)] focus-visible:shadow-[var(--focus-ring)]",
        tone === "onDark" &&
          "bg-white/12 text-[#F5C518] ring-1 ring-white/20 hover:bg-[#F5C518] hover:text-[#0A1E44]",
        tone === "hero" &&
          "bg-[var(--ios-fill)] text-[var(--ios-label)] hover:bg-[var(--ios-fill-secondary)] dark:bg-white/12 dark:text-[#F5C518] dark:ring-1 dark:ring-white/20 dark:hover:bg-[#F5C518] dark:hover:text-[#0A1E44]",
        tone === "default" &&
          "bg-[var(--ios-fill)] text-[var(--ios-label)] hover:bg-[var(--ios-fill-secondary)]",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={isDark ? "sun" : "moon"}
          initial={
            reduceMotion ? false : { opacity: 0, rotate: -40, scale: 0.7 }
          }
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={
            reduceMotion ? undefined : { opacity: 0, rotate: 40, scale: 0.7 }
          }
          transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="inline-flex"
        >
          {isDark ? (
            <Sun className="size-4 stroke-[1.75]" aria-hidden />
          ) : (
            <Moon className="size-4 stroke-[1.75]" aria-hidden />
          )}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
