"use client";

import { useLocale, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import type { FeesAccessGateDto } from "@/lib/api/fees";

type AcademicFeesSoftBlockProps = {
  gate: FeesAccessGateDto | null;
  className?: string;
};

/** Soft-block portail (Q-65 / BR-F05) — message bilingue serveur ou i18n de secours. */
export function AcademicFeesSoftBlock({ gate, className }: AcademicFeesSoftBlockProps) {
  const t = useTranslations("feesSoftBlock");
  const locale = useLocale();
  if (!gate?.blocked) return null;
  const serverMessage =
    locale.startsWith("fr") ? gate.messageFr?.trim() : gate.messageEn?.trim();
  return (
    <Alert
      className={className}
      tone="danger"
      title={t("title")}
      description={serverMessage || t("description")}
    />
  );
}
