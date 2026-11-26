"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import { AuthHeroPanel } from "@/components/auth/auth-hero-panel";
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

        <div className="flex w-full max-w-[380px] flex-col items-center lg:w-1/2 lg:max-w-none lg:justify-center lg:overflow-y-auto lg:px-10 lg:py-6">
          <div className="w-full max-w-[380px]">
            <AuthSchoolLogo />
            <div className="w-full rounded-[var(--radius-xl)] bg-[var(--ios-card)] p-6 shadow-[var(--ios-shadow)] transition-[background-color,box-shadow,color] duration-[var(--duration-slow)] ease-[var(--ease-emphasized)]">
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
