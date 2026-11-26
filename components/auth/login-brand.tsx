"use client";

import { useEffect } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BrandMark } from "@/components/layout/brand-mark";
import { cn } from "@/lib/utils/cn";
import { useSchoolBrandStore } from "@/stores/school-brand-store";

type LoginBrandProps = {
  schoolId: string;
  /** Dans AuthShell : pas de marge bas / largeur forcée. */
  embedded?: boolean;
  /** Texte clair + logo sur plaque claire (panneau navy desktop). */
  onDarkDesktop?: boolean;
};

/** Logo Bee SM + nom établissement (API publique) sur les écrans auth. */
export function LoginBrand({
  schoolId,
  embedded = false,
  onDarkDesktop = false,
}: LoginBrandProps) {
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const hydratePublic = useSchoolBrandStore((s) => s.hydratePublic);
  const displayName = useSchoolBrandStore((s) => s.displayName);
  const school = useSchoolBrandStore((s) => s.school);

  useEffect(() => {
    void hydratePublic(schoolId || null);
  }, [hydratePublic, schoolId]);

  const name = school ? displayName(locale) : tCommon("schoolName");

  return (
    <div
      className={cn(
        "flex w-full flex-col",
        embedded
          ? "items-center text-center"
          : "mb-8 max-w-[380px] items-center text-center",
      )}
    >
      <BrandMark
        variant="platform"
        size="lg"
        alt={tCommon("appName")}
        className={cn(
          "mb-4",
          onDarkDesktop &&
            "lg:mb-3 lg:size-[7.5rem] lg:rounded-2xl lg:bg-white lg:p-2.5 lg:shadow-[0_12px_40px_rgba(0,0,0,0.25)] lg:ring-0",
        )}
      />
      <p
        className={cn(
          "text-[var(--text-footnote)] font-semibold uppercase tracking-[0.12em] text-[var(--ios-secondary-label)]",
          onDarkDesktop && "lg:text-[#F5C518]",
        )}
      >
        {name || tCommon("schoolName")}
      </p>
      {/* Sur navy, le logo contient déjà « Bee SM » — on évite le doublon. */}
      <h1
        className={cn(
          "mt-2 text-[var(--text-title1)] font-bold tracking-[-0.03em] text-[var(--ios-label)]",
          onDarkDesktop && "lg:hidden",
        )}
      >
        {tCommon("appName")}
      </h1>
    </div>
  );
}
