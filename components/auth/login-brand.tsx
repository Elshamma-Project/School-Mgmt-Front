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
};

/** Logo Bee SM + nom établissement (API publique) sur les écrans auth. */
export function LoginBrand({ schoolId, embedded = false }: LoginBrandProps) {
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
        className="mb-4 lg:mb-5 lg:size-40 lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none lg:ring-0"
      />
      <p className="text-[var(--text-footnote)] font-semibold uppercase tracking-[0.12em] text-[var(--ios-secondary-label)]">
        {name || tCommon("schoolName")}
      </p>
      <h1 className="mt-2 text-[var(--text-title1)] font-bold tracking-[-0.03em] text-[var(--ios-label)]">
        {tCommon("appName")}
      </h1>
    </div>
  );
}
