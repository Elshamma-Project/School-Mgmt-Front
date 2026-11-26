"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { LoginBrand } from "@/components/auth/login-brand";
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

/** Écran auth : 2 colonnes desktop (marque + pitch | carte formulaire). */
export function AuthShell({
  schoolId,
  children,
  lead,
  showProductPitch = true,
}: AuthShellProps) {
  const t = useTranslations("auth");
  const hydratePublic = useSchoolBrandStore((s) => s.hydratePublic);

  useEffect(() => {
    void hydratePublic(schoolId || null);
  }, [hydratePublic, schoolId]);

  return (
    <div className="relative flex min-h-dvh flex-col bg-[var(--ios-bg)]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_color-mix(in_srgb,var(--ios-blue)_12%,transparent),_transparent_55%)]"
      />

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 py-10">
        <div className="grid w-full max-w-[380px] items-center gap-8 lg:max-w-5xl lg:grid-cols-2 lg:gap-14 xl:gap-20">
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            {lead ?? <LoginBrand schoolId={schoolId} embedded />}

            {showProductPitch ? (
              <div className="mt-5 max-w-md space-y-3 lg:mt-6">
                <p className="text-[var(--text-title3)] font-semibold tracking-[-0.02em] text-[var(--ios-label)]">
                  {t("productPitchTitle")}
                </p>
                <p className="text-[var(--text-body)] leading-relaxed text-[var(--ios-secondary-label)]">
                  {t("productPitchBody")}
                </p>
                <ul className="space-y-2 text-left text-[var(--text-footnote)] text-[var(--ios-secondary-label)]">
                  <li className="flex gap-2">
                    <span
                      aria-hidden
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[var(--ios-blue)]"
                    />
                    <span>{t("productPitchPoint1")}</span>
                  </li>
                  <li className="flex gap-2">
                    <span
                      aria-hidden
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[var(--ios-blue)]"
                    />
                    <span>{t("productPitchPoint2")}</span>
                  </li>
                  <li className="flex gap-2">
                    <span
                      aria-hidden
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[var(--ios-blue)]"
                    />
                    <span>{t("productPitchPoint3")}</span>
                  </li>
                </ul>
              </div>
            ) : null}

            <div className="mt-8 hidden items-center gap-2 lg:flex">
              <ThemeToggle />
              <LocaleSwitcher className="w-auto" />
            </div>
          </div>

          <div className="w-full">
            <div className="w-full rounded-[var(--radius-xl)] bg-[var(--ios-card)] p-6 shadow-[var(--ios-shadow)]">
              {children}
            </div>

            <div className="mt-8 flex items-center justify-center gap-2 lg:hidden">
              <ThemeToggle />
              <LocaleSwitcher className="w-auto" />
            </div>
          </div>
        </div>
      </div>

      <AppFooter schoolId={schoolId} />
    </div>
  );
}
