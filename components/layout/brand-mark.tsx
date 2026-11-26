"use client";

import { useSyncExternalStore } from "react";
import { BEE_SM_LOGO_PATH } from "@/lib/brand/assets";
import { cn } from "@/lib/utils/cn";
import {
  peekSchoolLogoUrl,
  subscribeSchoolLogoCache,
} from "@/lib/school/logo-cache";
import { useSchoolBrandStore } from "@/stores/school-brand-store";

type BrandMarkProps = {
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
  alt?: string;
  /**
   * `platform` = logo Bee SM (auth, SEO, hors panel).
   * `school` = logo établissement si défini, sinon Bee SM (panel + documents).
   */
  variant?: "platform" | "school";
};

const SIZE_CLASS = {
  sm: "size-8",
  md: "size-10",
  lg: "size-[72px]",
  xl: "size-24",
} as const;

const SIZE_PX = {
  sm: 32,
  md: 40,
  lg: 72,
  xl: 96,
} as const;

/**
 * Marque visuelle : Bee SM par défaut ; logo école uniquement en `variant="school"`
 * (panel & documents), avec repli Bee SM si l’école n’a pas de logo.
 */
export function BrandMark({
  className,
  size = "md",
  alt = "Bee SM",
  variant = "school",
}: BrandMarkProps) {
  const schoolId = useSchoolBrandStore((s) => s.school?.id ?? null);
  const storeLogoUrl = useSchoolBrandStore((s) => s.logoUrl);
  const cached = useSyncExternalStore(
    subscribeSchoolLogoCache,
    () => peekSchoolLogoUrl(schoolId),
    () => null,
  );

  const schoolSrc =
    variant === "school" ? storeLogoUrl || cached || null : null;
  const src = schoolSrc || BEE_SM_LOGO_PATH;
  const px = SIZE_PX[size];

  return (
    // eslint-disable-next-line @next/next/no-img-element -- blob / branding sans config remote
    <img
      src={src}
      alt={alt}
      width={px}
      height={px}
      decoding="async"
      className={cn(
        "shrink-0 rounded-full bg-[var(--ios-card)] object-contain p-0.5 shadow-[var(--ios-shadow-sm)] ring-1 ring-[var(--ios-separator)]",
        SIZE_CLASS[size],
        className,
      )}
    />
  );
}
