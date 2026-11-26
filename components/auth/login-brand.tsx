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
  /** Panneau héros desktop (clair ou noir selon le thème). */
  heroPanel?: boolean;
};

/** Logo Bee SM + nom établissement (API publique) sur les écrans auth. */
export function LoginBrand({
  schoolId,
  embedded = false,
  heroPanel = false,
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
          heroPanel &&
            "lg:mb-3 lg:size-36 lg:rounded-2xl lg:bg-transparent lg:p-0 lg:shadow-none lg:ring-0",
        )}
      />
      <p
        className={cn(
          "text-[var(--text-footnote)] font-semibold uppercase tracking-[0.12em] text-[var(--ios-secondary-label)]",
          heroPanel && "lg:text-[#0A1E44] lg:dark:text-[#F5C518]",
        )}
      >
        {name || tCommon("schoolName")}
      </p>
      {/* Sur héros desktop, le logo contient déjà « Bee SM ». */}
      <h1
        className={cn(
          "mt-2 text-[var(--text-title1)] font-bold tracking-[-0.03em] text-[var(--ios-label)]",
          heroPanel && "lg:hidden",
        )}
      >
        {tCommon("appName")}
      </h1>
    </div>
  );
}
