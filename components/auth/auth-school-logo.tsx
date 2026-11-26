"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSchoolBrandStore } from "@/stores/school-brand-store";

/**
 * Logo établissement au-dessus du formulaire — uniquement s’il est défini
 * (jamais le repli Bee SM).
 */
export function AuthSchoolLogo() {
  const t = useTranslations("common");
  const locale = useLocale();
  const school = useSchoolBrandStore((s) => s.school);
  const logoUrl = useSchoolBrandStore((s) => s.logoUrl);
  const displayName = useSchoolBrandStore((s) => s.displayName);

  if (!school?.hasLogo || !logoUrl) return null;

  const alt = displayName(locale) || t("schoolName");

  return (
    <div className="mb-5 flex justify-center lg:mb-4">
      {/* eslint-disable-next-line @next/next/no-img-element -- blob / URL école */}
      <img
        src={logoUrl}
        alt={alt}
        width={56}
        height={56}
        decoding="async"
        className="size-14 rounded-full bg-[var(--ios-card)] object-cover shadow-[var(--ios-shadow-sm)] ring-1 ring-[var(--ios-separator)] lg:size-12"
      />
    </div>
  );
}
