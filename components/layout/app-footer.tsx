"use client";

import { useEffect } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BEE_SM_BRAND } from "@/lib/brand/assets";
import { cn } from "@/lib/utils/cn";
import { useSchoolBrandStore } from "@/stores/school-brand-store";

type AppFooterProps = {
  className?: string;
  schoolId?: string;
};

/** Pied de page — © école · Bee SM · Powered by KOBE · droits. */
export function AppFooter({ className, schoolId }: AppFooterProps) {
  const t = useTranslations("common");
  const locale = useLocale();
  const year = new Date().getFullYear();
  const hydratePublic = useSchoolBrandStore((s) => s.hydratePublic);
  const displayName = useSchoolBrandStore((s) => s.displayName);
  const school = useSchoolBrandStore((s) => s.school);

  useEffect(() => {
    if (schoolId) void hydratePublic(schoolId);
  }, [hydratePublic, schoolId]);

  const schoolName =
    (school ? displayName(locale) : "") || t("schoolName");

  return (
    <footer
      className={cn(
        "relative z-10 px-5 pb-6 pt-2 text-center text-[var(--text-caption)] leading-relaxed text-[var(--ios-tertiary-label)]",
        className,
      )}
    >
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-x-2 gap-y-2">
        <p className="inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
          <span>
            © {year}{" "}
            <span className="font-semibold text-[var(--ios-label)]">
              {schoolName}
            </span>
          </span>
          <span aria-hidden className="text-[var(--ios-quaternary-label)]">
            ·
          </span>
          <span className="font-medium text-[var(--ios-secondary-label)]">
            {t("appName")}
          </span>
        </p>

        <span aria-hidden className="text-[var(--ios-quaternary-label)]">
          ·
        </span>

        <a
          href={BEE_SM_BRAND.kobeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="pressable inline-flex items-center gap-1.5 rounded-full bg-[var(--ios-fill)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)] transition-colors hover:bg-[var(--ios-fill-secondary)] focus-visible:shadow-[var(--focus-ring)]"
        >
          <span>{t("poweredBy")}</span>
          <span className="text-[var(--ios-blue)]">{BEE_SM_BRAND.kobeName}</span>
        </a>

        <span aria-hidden className="text-[var(--ios-quaternary-label)]">
          ·
        </span>

        <p>{t("allRightsReserved")}</p>
      </div>
    </footer>
  );
}
