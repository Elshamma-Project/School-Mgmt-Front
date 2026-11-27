import { ApiError } from "@/types/api";
import { apiRequest } from "./client";

export type SolvencyStatus =
  | "SOLVENT"
  | "PENDING"
  | "INSOLVENT"
  | "NOT_APPLICABLE";

export type SolvencySnapshot = {
  studentId: string;
  status: SolvencyStatus;
};

export async function listSolvencySnapshots(options: {
  academicYearId: string;
  studentIds: string[];
  schoolId?: string | null;
}): Promise<SolvencySnapshot[]> {
  const ids = options.studentIds.filter(Boolean);
  if (!ids.length) return [];
  const qs = new URLSearchParams();
  qs.set("academicYearId", options.academicYearId);
  qs.set("studentIds", ids.join(","));
  if (options.schoolId) qs.set("schoolId", options.schoolId);
  return apiRequest<SolvencySnapshot[]>(`/api/v1/fees/solvency?${qs}`);
}

export type InstallmentUnpaidCount = {
  index: number;
  unpaidCount: number;
};

export type FeesUnpaidSummary = {
  academicYearId: string;
  enrollmentUnpaid: number;
  installmentsUnpaid: InstallmentUnpaidCount[];
  insolventStudents: number;
};

export type TuitionInstallmentDto = {
  index: number;
  amount: string | number;
  dueDate: string;
};

export type TuitionExtraFeeDto = {
  index: number;
  code: string | null;
  labelFr: string;
  labelEn: string;
  amount: string | number;
  dueDate: string;
};

export type TuitionScheduleResponse = {
  id: string;
  schoolId: string;
  academicYearId: string;
  levelId: string;
  levelLabel: string;
  enrollmentFee: string | number;
  installments: TuitionInstallmentDto[];
  extraFees?: TuitionExtraFeeDto[];
  currency: string;
  active: boolean;
};

export type UpsertTuitionSchedulePayload = {
  academicYearId: string;
  levelId: string;
  enrollmentFee: number;
  installments: Array<{
    index: number;
    amount: number;
    dueDate: string;
  }>;
  extraFees?: Array<{
    index: number;
    code?: string | null;
    labelFr: string;
    labelEn: string;
    amount: number;
    dueDate: string;
  }>;
  currency?: string;
  schoolId?: string | null;
};

/** Suggestion UI (Q-81) — jamais imposée ; codes de niveau FR/EN Cameroun. */
export function suggestedExamFee(levelCode: string): {
  code: string;
  labelFr: string;
  labelEn: string;
} | null {
  const code = levelCode
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (
    code === "3EME" ||
    code === "3E" ||
    code === "TROISIEME" ||
    code.startsWith("3EME")
  ) {
    return { code: "BEPC", labelFr: "Frais BEPC", labelEn: "BEPC exam fee" };
  }
  if (
    code === "1ERE" ||
    code === "1RE" ||
    code === "PREMIERE" ||
    code.startsWith("1ERE")
  ) {
    return {
      code: "PROBATOIRE",
      labelFr: "Frais Probatoire",
      labelEn: "Probatoire exam fee",
    };
  }
  if (
    code === "TLE" ||
    code === "TERMINALE" ||
    code === "TERM" ||
    code.startsWith("TERMINALE") ||
    code.startsWith("TLE")
  ) {
    return { code: "BAC", labelFr: "Frais BAC", labelEn: "BAC exam fee" };
  }
  if (code === "FORM5" || code === "F5" || code.includes("FORM5")) {
    return {
      code: "GCE_OL",
      labelFr: "Frais GCE Ordinary Level",
      labelEn: "GCE Ordinary Level fee",
    };
  }
  if (
    code === "UPPERSIXTH" ||
    code === "U6" ||
    code.includes("UPPERSIXTH") ||
    code.includes("UPPER6")
  ) {
    return {
      code: "GCE_AL",
      labelFr: "Frais GCE Advanced Level",
      labelEn: "GCE Advanced Level fee",
    };
  }
  return null;
}

export async function listTuitionSchedules(options: {
  academicYearId: string;
  schoolId?: string | null;
}): Promise<TuitionScheduleResponse[]> {
  const qs = new URLSearchParams();
  qs.set("academicYearId", options.academicYearId);
  if (options.schoolId?.trim()) qs.set("schoolId", options.schoolId.trim());
  return apiRequest<TuitionScheduleResponse[]>(`/api/v1/fees/schedules?${qs}`);
}

export async function upsertTuitionSchedule(
  payload: UpsertTuitionSchedulePayload,
): Promise<TuitionScheduleResponse> {
  return apiRequest<TuitionScheduleResponse>("/api/v1/fees/schedules", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export type TuitionScheduleDefaultsResponse = {
  id: string;
  schoolId: string;
  academicYearId: string;
  enrollmentFee: string | number;
  installments: TuitionInstallmentDto[];
  currency: string;
  seededLevelIds?: string[];
};

export type UpsertTuitionScheduleDefaultsPayload = {
  academicYearId: string;
  enrollmentFee: number;
  installments: Array<{
    index: number;
    amount: number;
    dueDate: string;
  }>;
  currency?: string;
  /** Niveaux sans barème à amorcer automatiquement. */
  seedLevelIds?: string[];
  schoolId?: string | null;
};

export async function getTuitionScheduleDefaults(options: {
  academicYearId: string;
  schoolId?: string | null;
}): Promise<TuitionScheduleDefaultsResponse | null> {
  const qs = new URLSearchParams();
  qs.set("academicYearId", options.academicYearId);
  if (options.schoolId?.trim()) qs.set("schoolId", options.schoolId.trim());
  try {
    return await apiRequest<TuitionScheduleDefaultsResponse>(
      `/api/v1/fees/schedule-defaults?${qs}`,
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function upsertTuitionScheduleDefaults(
  payload: UpsertTuitionScheduleDefaultsPayload,
): Promise<TuitionScheduleDefaultsResponse> {
  return apiRequest<TuitionScheduleDefaultsResponse>("/api/v1/fees/schedule-defaults", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function syncLevelScheduleFromDefaults(options: {
  academicYearId: string;
  levelId: string;
  schoolId?: string | null;
}): Promise<TuitionScheduleResponse> {
  return apiRequest<TuitionScheduleResponse>("/api/v1/fees/schedules/sync-defaults", {
    method: "POST",
    body: JSON.stringify({
      academicYearId: options.academicYearId,
      levelId: options.levelId,
      schoolId: options.schoolId ?? undefined,
    }),
  });
}

/** Suggestion UI : fin du mois de startDate +(index−1) (Q-68). */
export function defaultInstallmentDueDate(
  yearStartDate: string,
  index: number,
): string {
  const start = new Date(`${yearStartDate.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(start.getTime()) || index < 1) {
    return yearStartDate.slice(0, 10);
  }
  const end = new Date(start.getFullYear(), start.getMonth() + index, 0);
  const y = end.getFullYear();
  const m = String(end.getMonth() + 1).padStart(2, "0");
  const d = String(end.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function getFeesUnpaidSummary(options: {
  academicYearId: string;
  schoolId?: string | null;
}): Promise<FeesUnpaidSummary> {
  const qs = new URLSearchParams();
  qs.set("academicYearId", options.academicYearId);
  if (options.schoolId?.trim()) qs.set("schoolId", options.schoolId.trim());
  return apiRequest<FeesUnpaidSummary>(`/api/v1/fees/unpaid-summary?${qs}`);
}

export type ExclusionRisk = {
  day14: number;
  day21: number;
  day28OrMax: number;
  graceDays: number;
};

export type LevelInsolvency = {
  levelId: string;
  levelLabel: string;
  insolventCount: number;
  studentCount: number;
};

export type RecentPayments = {
  last7DaysCount: number;
  last7DaysAmount: string | number;
  last30DaysCount: number;
  last30DaysAmount: string | number;
};

export type PunctualityStats = {
  onTimeCount: number;
  lateCount: number;
  unpaidDueCount: number;
};

export type DailyAmount = {
  date: string;
  amount: string | number;
  count: number;
};

export type FeesDashboardSummary = {
  academicYearId: string;
  currency: string;
  enrollmentUnpaid: number;
  installmentsUnpaid: InstallmentUnpaidCount[];
  insolventStudents: number;
  solventStudents: number;
  pendingStudents: number;
  notApplicableStudents: number;
  totalDue: string | number;
  totalCollected: string | number;
  totalOutstanding: string | number;
  enrollmentFeeUnpaidStudents: number;
  studentsWithPenalties: number;
  penaltyTotalAmount: string | number;
  exclusionRisk: ExclusionRisk;
  insolventByLevel: LevelInsolvency[];
  recentPayments: RecentPayments;
  punctuality: PunctualityStats;
  dailyCollections: DailyAmount[];
};

export async function getFeesDashboardSummary(options: {
  academicYearId: string;
  schoolId?: string | null;
}): Promise<FeesDashboardSummary> {
  const qs = new URLSearchParams();
  qs.set("academicYearId", options.academicYearId);
  if (options.schoolId?.trim()) qs.set("schoolId", options.schoolId.trim());
  return apiRequest<FeesDashboardSummary>(`/api/v1/fees/dashboard-summary?${qs}`);
}

export type FeePaymentKind = "ENROLLMENT" | "INSTALLMENT" | "EXTRA" | "PENALTY";
export type FeePaymentMethod = "CASH" | "MOBILE_MONEY" | "BANK_TRANSFER" | "OTHER";
export type FeePaymentStatus = "RECORDED" | "VOID";

export type InstallmentSolvencyDto = {
  index: number;
  amount: string | number;
  dueDate: string;
  paidAmount: string | number;
  settled: boolean;
};

export type ExtraFeeSolvencyDto = {
  index: number;
  code: string | null;
  labelFr: string;
  labelEn: string;
  amount: string | number;
  dueDate: string;
  paidAmount: string | number;
  settled: boolean;
};

export type FeePaymentResponse = {
  id: string;
  schoolId: string;
  academicYearId: string;
  studentId: string;
  enrollmentId: string;
  classId: string;
  scheduleId: string;
  kind: FeePaymentKind;
  installmentIndex: number | null;
  amount: string | number;
  paidAt: string;
  method: FeePaymentMethod;
  reference: string | null;
  recordedByAccountId: string;
  note: string | null;
  status: FeePaymentStatus;
  voidedAt: string | null;
  voidReason: string | null;
};

export type StudentFeeAccountResponse = {
  studentId: string;
  academicYearId: string;
  enrollmentId: string | null;
  classId: string | null;
  classLabel: string | null;
  scheduleId: string | null;
  currency: string | null;
  solvency: SolvencyStatus;
  enrollmentFeeDue: string | number | null;
  enrollmentFeePaid: string | number | null;
  installments: InstallmentSolvencyDto[];
  extraFees?: ExtraFeeSolvencyDto[];
  payments: FeePaymentResponse[];
  /** Q-76 — écritures annulées (hors calcul solvabilité). */
  voidedPayments?: FeePaymentResponse[];
  feesExcluded?: boolean;
  penaltyTotalAccrued?: string | number;
  penaltyPaid?: string | number;
  penaltySettled?: boolean;
  tuitionSettled?: boolean;
  canReactivateAfterFees?: boolean;
};

export async function getStudentFeeAccount(options: {
  studentId: string;
  academicYearId: string;
  schoolId?: string | null;
}): Promise<StudentFeeAccountResponse> {
  const qs = new URLSearchParams();
  qs.set("academicYearId", options.academicYearId);
  if (options.schoolId?.trim()) qs.set("schoolId", options.schoolId.trim());
  return apiRequest<StudentFeeAccountResponse>(
    `/api/v1/fees/students/${encodeURIComponent(options.studentId)}/account?${qs}`,
  );
}

export type FeesAccessGateDto = {
  studentId: string;
  academicYearId: string;
  solvency: SolvencyStatus;
  blocked: boolean;
  enrollmentSettled: boolean;
  reasonCode?: string | null;
  messageFr?: string | null;
  messageEn?: string | null;
};

/** BR-F05 / Q-65 — porte soft-block notes / EDT / bulletins. */
export async function getStudentAcademicAccess(options: {
  studentId: string;
  academicYearId: string;
  schoolId?: string | null;
}): Promise<FeesAccessGateDto> {
  const qs = new URLSearchParams();
  qs.set("academicYearId", options.academicYearId);
  if (options.schoolId?.trim()) qs.set("schoolId", options.schoolId.trim());
  return apiRequest<FeesAccessGateDto>(
    `/api/v1/fees/students/${encodeURIComponent(options.studentId)}/academic-access?${qs}`,
  );
}

export type FeesAccessResponse = {
  canRead: boolean;
  canManageSchedules: boolean;
  canRecordPayments: boolean;
  canManagePolicy?: boolean;
};

export async function getFeesAccess(
  schoolId?: string | null,
): Promise<FeesAccessResponse> {
  const qs = new URLSearchParams();
  if (schoolId?.trim()) qs.set("schoolId", schoolId.trim());
  const suffix = qs.toString() ? `?${qs}` : "";
  return apiRequest<FeesAccessResponse>(`/api/v1/fees/access${suffix}`);
}

export type RecordFeePaymentPayload = {
  academicYearId: string;
  studentId: string;
  kind: FeePaymentKind;
  installmentIndex?: number | null;
  amount: number;
  paidAt?: string | null;
  method?: FeePaymentMethod;
  reference?: string | null;
  note?: string | null;
  schoolId?: string | null;
};

export async function recordFeePayment(
  payload: RecordFeePaymentPayload,
): Promise<FeePaymentResponse> {
  return apiRequest<FeePaymentResponse>("/api/v1/fees/payments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export type VoidFeePaymentPayload = {
  reason: string;
  schoolId?: string | null;
};

export async function voidFeePayment(
  paymentId: string,
  payload: VoidFeePaymentPayload,
): Promise<FeePaymentResponse> {
  return apiRequest<FeePaymentResponse>(
    `/api/v1/fees/payments/${encodeURIComponent(paymentId)}/void`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

/** Reçu PDF inscription (Q-69). */
export async function downloadEnrollmentReceiptPdf(
  paymentId: string,
  schoolId?: string | null,
): Promise<Blob> {
  const qs = new URLSearchParams();
  if (schoolId?.trim()) qs.set("schoolId", schoolId.trim());
  const suffix = qs.toString() ? `?${qs}` : "";
  return apiRequest<Blob>(
    `/api/v1/fees/payments/${encodeURIComponent(paymentId)}/receipt-pdf${suffix}`,
    { responseType: "blob" },
  );
}

export type FeesPolicyResponse = {
  id: string;
  schoolId: string;
  reminderDaysBeforeDue: number[];
  remindOnDueDate: boolean;
  weeklyPenaltyAmount: string | number;
  currency: string;
  maxInsolvencyGraceDays: number;
  exclusionEnabled: boolean;
  exclusionWarningDaysBefore: number;
  active: boolean;
};

export type UpdateFeesPolicyPayload = {
  reminderDaysBeforeDue: number[];
  remindOnDueDate: boolean;
  weeklyPenaltyAmount: number;
  currency?: string;
  maxInsolvencyGraceDays: number;
  exclusionEnabled: boolean;
  exclusionWarningDaysBefore: number;
  active?: boolean;
  schoolId?: string | null;
};

export async function getFeesPolicy(
  schoolId?: string | null,
): Promise<FeesPolicyResponse> {
  const qs = new URLSearchParams();
  if (schoolId?.trim()) qs.set("schoolId", schoolId.trim());
  const suffix = qs.toString() ? `?${qs}` : "";
  return apiRequest<FeesPolicyResponse>(`/api/v1/fees/policy${suffix}`);
}

export async function updateFeesPolicy(
  payload: UpdateFeesPolicyPayload,
): Promise<FeesPolicyResponse> {
  return apiRequest<FeesPolicyResponse>("/api/v1/fees/policy", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export type ReactivateAfterFeesPayload = {
  academicYearId: string;
  schoolId?: string | null;
};

export type ReactivateAfterFeesResponse = {
  studentId: string;
  academicYearId: string;
  active: boolean;
  feesExcluded: boolean;
};

/** Q-80 — Direction : réactivation après soldes tuition + pénalités. */
export async function reactivateStudentAfterFees(
  studentId: string,
  payload: ReactivateAfterFeesPayload,
): Promise<ReactivateAfterFeesResponse> {
  return apiRequest<ReactivateAfterFeesResponse>(
    `/api/v1/fees/students/${encodeURIComponent(studentId)}/reactivate`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}
