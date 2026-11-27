"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getStudentAcademicAccess,
  type FeesAccessGateDto,
} from "@/lib/api/fees";
import { isAuthFailure } from "@/types/api";

/** Charge la porte BR-F05 pour un élève / année (soft-block portail). */
export function useAcademicAccess(options: {
  studentId: string | null | undefined;
  academicYearId: string | null | undefined;
  schoolId?: string | null;
  enabled?: boolean;
}) {
  const { studentId, academicYearId, schoolId, enabled = true } = options;
  const [gate, setGate] = useState<FeesAccessGateDto | null>(null);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!enabled || !studentId?.trim() || !academicYearId?.trim()) {
      setGate(null);
      setLoading(false);
      return null;
    }
    setLoading(true);
    try {
      const next = await getStudentAcademicAccess({
        studentId,
        academicYearId,
        schoolId,
      });
      setGate(next);
      return next;
    } catch (err) {
      if (isAuthFailure(err)) return null;
      setGate(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [academicYearId, enabled, schoolId, studentId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return {
    gate,
    blocked: Boolean(gate?.blocked),
    loading,
    reload,
  };
}
