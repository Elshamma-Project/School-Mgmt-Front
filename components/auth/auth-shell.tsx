"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AuthHeroPanel } from "@/components/auth/auth-hero-panel";
import { AuthNightBees } from "@/components/auth/auth-night-bees";
import { AuthSchoolLogo } from "@/components/auth/auth-school-logo";
import { AppFooter } from "@/components/layout/app-footer";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { useSchoolBrandStore } from "@/stores/school-brand-store";

type AuthShellProps = {
  schoolId: string;
  children: ReactNode;
  /** Contenu gauche optionnel (ex. titre change-password). */
  lead?: ReactNode;
  showProductPitch?: boolean;
};

/** Écran auth : mobile = layout d’origine ; desktop = héros navy | formulaire. */
export function AuthShell({
  schoolId,
  children,
  lead,
  showProductPitch = true,
}: AuthShellProps) {
  const hydratePublic = useSchoolBrandStore((s) => s.hydratePublic);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    void hydratePublic(schoolId || null);
  }, [hydratePublic, schoolId]);

  return (
    <div className="relative flex min-h-dvh flex-col bg-[var(--ios-bg)] transition-[background-color] duration-[var(--duration-slow)] ease-[var(--ease-emphasized)] lg:h-dvh lg:overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_color-mix(in_srgb,var(--ios-blue)_12%,transparent),_transparent_55%)] lg:hidden"
      />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-5 py-10 lg:flex-row lg:items-stretch lg:justify-stretch lg:overflow-hidden lg:p-0">
        <AuthHeroPanel
          schoolId={schoolId}
          lead={lead}
          showProductPitch={showProductPitch}
        />

        <div className="relative flex w-full max-w-[380px] flex-col items-center overflow-hidden transition-[background-color] duration-500 ease-[var(--ease-emphasized)] lg:w-1/2 lg:max-w-none lg:min-h-0 lg:justify-center lg:overflow-hidden lg:bg-[var(--ios-bg)] lg:px-10 lg:py-4">
          {/* Halo discret panneau formulaire */}
          <div aria-hidden className="pointer-events-none absolute inset-0 hidden lg:block">
            <motion.div
              className="absolute -top-16 right-[-10%] size-[180px] rounded-full bg-[#F5C518]/[0.07] blur-3xl dark:bg-[#F5C518]/10"
              animate={
                reduceMotion
                  ? undefined
                  : { x: [0, -8, 0], y: [0, 10, 0], opacity: [0.4, 0.7, 0.4] }
              }
              transition={{ duration: 17, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.div
              className="absolute -bottom-20 left-[-5%] size-[160px] rounded-full bg-[#0A1E44]/[0.03] blur-3xl dark:bg-[#F5C518]/[0.08]"
              animate={
                reduceMotion
                  ? undefined
                  : { x: [0, 8, 0], y: [0, -8, 0], opacity: [0.35, 0.6, 0.35] }
              }
              transition={{ duration: 19, repeat: Infinity, ease: "easeInOut" }}
            />
            <AuthNightBees side="right" />
          </div>

          {/* Nuit : relais du fondu */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 hidden w-20 bg-gradient-to-r from-[color-mix(in_srgb,black_35%,var(--ios-bg))] to-transparent lg:dark:block"
          />
          <div className="relative z-[1] w-full max-w-[380px]">
            <AuthSchoolLogo />
            <div className="w-full rounded-[var(--radius-xl)] bg-[var(--ios-card)] p-6 shadow-[var(--ios-shadow)] transition-[background-color,box-shadow,color] duration-500 ease-[var(--ease-emphasized)] lg:p-5">
              {children}
            </div>
          </div>

          <div className="mt-8 flex items-center justify-center gap-2 lg:hidden">
            <ThemeToggle />
            <LocaleSwitcher className="w-auto" />
          </div>
        </div>
      </div>

      <AppFooter schoolId={schoolId} className="shrink-0" />
    </div>
  );
}
