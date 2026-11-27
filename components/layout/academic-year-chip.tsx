"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { listAcademicYears } from "@/lib/api/academic";
import { useAuthStore } from "@/stores/auth-store";
import { isAuthFailure } from "@/types/api";

type YearChip = {
  label: string;
  status: string;
  locked: boolean;
};

/**
 * Année scolaire courante dans le topbar (à gauche des notifications).
 * Affiche uniquement libellé + statut — pas de bandeau « Année scolaire ».
 */
export function AcademicYearChip() {
  const t = useTranslations("common");
  const schoolId = useAuthStore((s) => s.user?.schoolId);
  const [year, setYear] = useState<YearChip | null>(null);

  useEffect(() => {
    if (!schoolId) {
      setYear(null);
      return;
    }
    let cancelled = false;
    void listAcademicYears({ page: 0, size: 20, schoolId })
      .then((page) => {
        if (cancelled) return;
        const current =
          page.content.find((y) => y.current) ??
          page.content.find((y) => y.status === "ACTIVE") ??
          page.content[0] ??
          null;
        if (!current) {
          setYear(null);
          return;
        }
        setYear({
          label: current.label,
          status: current.status,
          locked: Boolean(current.locked),
        });
      })
      .catch((error) => {
        if (isAuthFailure(error) || cancelled) return;
        setYear(null);
      });
    return () => {
      cancelled = true;
    };
  }, [schoolId]);

  if (!year) return null;

  const statusLabel = t.has(`yearStatus.${year.status}`)
    ? t(`yearStatus.${year.status}`)
    : year.status;

  return (
    <div
      className="hidden max-w-[240px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] px-2.5 py-1 shadow-[var(--ios-shadow)] sm:inline-flex"
      title={`${t("academicYear")}: ${year.label}`}
    >
      <span className="truncate text-[12px] font-semibold tracking-[-0.01em] text-[var(--ios-label)]">
        {year.label}
      </span>
      <Badge
        tone={year.locked ? "warning" : year.status === "ACTIVE" ? "success" : "neutral"}
        className="shrink-0"
      >
        {statusLabel}
      </Badge>
    </div>
  );
}
