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

      <div className="relative z-10 flex flex-1 flex-col lg:flex-row">
        {/* Colonne gauche — marque + pitch (desktop) ; empilé au-dessus sur mobile */}
        <div className="flex w-full flex-col items-center justify-center bg-[var(--ios-card)] px-5 pt-10 pb-6 lg:w-1/2 lg:px-10 lg:py-10">
          <div className="flex w-full max-w-[380px] flex-col items-center text-center">
            {lead ?? <LoginBrand schoolId={schoolId} embedded />}

            {showProductPitch ? (
              <div className="mt-6 hidden w-full max-w-md space-y-3 lg:block">
                <p className="text-[var(--text-title3)] font-semibold tracking-[-0.02em] text-[var(--ios-label)]">
                  {t("productPitchTitle")}
                </p>
                <p className="text-[var(--text-body)] leading-relaxed text-[var(--ios-secondary-label)]">
                  {t("productPitchBody")}
                </p>
                <ul className="mx-auto max-w-sm space-y-2 text-left text-[var(--text-footnote)] text-[var(--ios-secondary-label)]">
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

            <div className="mt-8 hidden items-center justify-center gap-2 lg:flex">
              <ThemeToggle />
              <LocaleSwitcher className="w-auto" />
            </div>
          </div>
        </div>

        {/* Colonne droite — formulaire centré dans sa moitié */}
        <div className="flex w-full flex-col items-center justify-center px-5 pb-10 lg:w-1/2 lg:px-10 lg:py-10">
          <div className="w-full max-w-[380px]">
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
