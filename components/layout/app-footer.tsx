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

/** Pied de page — bandeau noir · © école · Bee SM · Powered by KOBE · droits. */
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
        "relative z-10 bg-black px-5 py-4 text-center text-[var(--text-caption)] leading-relaxed text-white/45",
        className,
      )}
    >
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-x-2 gap-y-2">
        <p className="inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
          <span>
            © {year}{" "}
            <span className="font-semibold text-[#F5C518]">{schoolName}</span>
          </span>
          <span aria-hidden className="text-white/25">
            ·
          </span>
          <span className="font-medium text-white/70">{t("appName")}</span>
        </p>

        <span aria-hidden className="text-white/25">
          ·
        </span>

        <a
          href={BEE_SM_BRAND.kobeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="pressable inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.06em] transition-colors hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a84ff]"
        >
          <span className="text-white">{t("poweredBy")}</span>
          <span className="text-[#0a84ff]">{BEE_SM_BRAND.kobeName}</span>
        </a>

        <span aria-hidden className="text-white/25">
          ·
        </span>

        <p>{t("allRightsReserved")}</p>
      </div>
    </footer>
  );
}
