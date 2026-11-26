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

export type FeesUnpaidSummary = {
  academicYearId: string;
  enrollmentUnpaid: number;
  installment1Unpaid: number;
  installment2Unpaid: number;
  installment3Unpaid: number;
  insolventStudents: number;
};

export async function getFeesUnpaidSummary(options: {
  academicYearId: string;
  schoolId?: string | null;
}): Promise<FeesUnpaidSummary> {
  const qs = new URLSearchParams();
  qs.set("academicYearId", options.academicYearId);
  if (options.schoolId?.trim()) qs.set("schoolId", options.schoolId.trim());
  return apiRequest<FeesUnpaidSummary>(`/api/v1/fees/unpaid-summary?${qs}`);
}

export type FeePaymentKind = "ENROLLMENT" | "INSTALLMENT";
export type FeePaymentMethod = "CASH" | "MOBILE_MONEY" | "BANK_TRANSFER" | "OTHER";
export type FeePaymentStatus = "RECORDED" | "VOID";

export type InstallmentSolvencyDto = {
  index: number;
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
  payments: FeePaymentResponse[];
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
