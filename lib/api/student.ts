import { apiRequest } from "./client";

export type PageResponse<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

export type StudentContactDto = {
  phones: string[];
  email: string | null;
  address: string | null;
  city: string | null;
};

export type GuardianRelationship =
  | "FATHER"
  | "MOTHER"
  | "LEGAL_GUARDIAN"
  | "OTHER";

export type GuardianLinkDto = {
  guardianId: string;
  relationship: GuardianRelationship;
  primary: boolean;
  canViewGrades: boolean;
  canDownloadReportCards: boolean;
};

export type StudentResponse = {
  id: string;
  schoolId: string;
  matricule: string;
  lastName: string;
  firstName: string;
  fullName: string;
  sex: "MALE" | "FEMALE" | null;
  dateOfBirth: string | null;
  /** Âge en années révolues (Africa/Douala), dérivé de dateOfBirth. */
  age?: number | null;
  placeOfBirth: string | null;
  nationality: string | null;
  /** Photo scolaire bulletin (≠ avatar compte). */
  photoFileId: string | null;
  hasSchoolPhoto: boolean;
  contact: StudentContactDto;
  guardians: GuardianLinkDto[];
  active: boolean;
  /** Motif système (ex. FEES_INSOLVENCY_EXCLUSION) — bloque la réactivation générique. */
  inactiveReasonCode?: string | null;
};

export type EnrollmentResponse = {
  id: string;
  schoolId: string;
  academicYearId: string;
  studentId: string;
  classId: string;
  levelId: string;
  rollNumber: number | null;
  repeater: boolean;
  newStudent: boolean;
  status: string;
  enrolledOn: string | null;
  leftOn: string | null;
  previousSchool: string | null;
  /** Enrichi côté API depuis Student. */
  studentMatricule?: string | null;
  studentFullName?: string | null;
  studentSex?: "MALE" | "FEMALE" | null;
};

function schoolParams(schoolId?: string | null): Record<string, string> {
  return schoolId?.trim() ? { schoolId: schoolId.trim() } : {};
}

function toSearch(params: Record<string, string | number | boolean | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  return search.toString();
}

export async function listStudents(options: {
  page?: number;
  size?: number;
  active?: boolean | null;
  q?: string | null;
  schoolId?: string | null;
} = {}): Promise<PageResponse<StudentResponse>> {
  const qs = toSearch({
    page: options.page ?? 0,
    size: options.size ?? 100,
    active: options.active ?? null,
    q: options.q?.trim() || null,
    ...schoolParams(options.schoolId),
  });
  return apiRequest<PageResponse<StudentResponse>>(`/api/v1/students?${qs}`);
}

export async function getStudent(
  id: string,
  schoolId?: string | null,
): Promise<StudentResponse> {
  const qs = toSearch(schoolParams(schoolId));
  const suffix = qs ? `?${qs}` : "";
  return apiRequest<StudentResponse>(`/api/v1/students/${encodeURIComponent(id)}${suffix}`);
}

export type StudentYearRecordResponse = {
  enrollmentId: string;
  studentId: string;
  academicYearId: string;
  academicYearLabel: string | null;
  academicYearStatus: string | null;
  classId: string;
  className: string | null;
  levelId: string;
  levelCode: string | null;
  rollNumber: number | null;
  status: string;
  enrolledOn: string | null;
  leftOn: string | null;
  repeater: boolean;
};

export type StudentAcademicRecordResponse = {
  studentId: string;
  schoolId: string;
  years: StudentYearRecordResponse[];
};

export async function getStudentAcademicRecord(
  id: string,
  schoolId?: string | null,
): Promise<StudentAcademicRecordResponse> {
  const qs = toSearch(schoolParams(schoolId));
  const suffix = qs ? `?${qs}` : "";
  return apiRequest<StudentAcademicRecordResponse>(
    `/api/v1/students/${encodeURIComponent(id)}/academic-record${suffix}`,
  );
}

export async function fetchStudentSchoolPhotoBlob(
  id: string,
  schoolId?: string | null,
): Promise<Blob | null> {
  const qs = toSearch(schoolParams(schoolId));
  const suffix = qs ? `?${qs}` : "";
  try {
    return await apiRequest<Blob>(
      `/api/v1/students/${encodeURIComponent(id)}/school-photo${suffix}`,
      { responseType: "blob", clearSessionOnFailure: false, cache: "no-store" },
    );
  } catch {
    return null;
  }
}

/** Photo scolaire (bulletin / carte) — distincte de l’avatar compte. */
export async function uploadStudentSchoolPhoto(
  id: string,
  file: File,
  schoolId?: string | null,
): Promise<StudentResponse> {
  const form = new FormData();
  form.append("file", file);
  const qs = toSearch(schoolParams(schoolId));
  const suffix = qs ? `?${qs}` : "";
  return apiRequest<StudentResponse>(
    `/api/v1/students/${encodeURIComponent(id)}/school-photo${suffix}`,
    { method: "PUT", body: form },
  );
}

export type GuardianResponse = {
  id: string;
  schoolId: string;
  lastName: string;
  firstName: string;
  fullName: string;
  sex?: "MALE" | "FEMALE" | null;
  profession?: string | null;
  contact: StudentContactDto;
  active: boolean;
  /** Compte parent lié (UserAccount GUARDIAN). */
  hasLoginAccount?: boolean;
  /** E-mail / username de connexion du compte parent. */
  loginUsername?: string | null;
};

export async function getGuardian(
  id: string,
  schoolId?: string | null,
): Promise<GuardianResponse> {
  const qs = toSearch(schoolParams(schoolId));
  const suffix = qs ? `?${qs}` : "";
  return apiRequest<GuardianResponse>(`/api/v1/guardians/${encodeURIComponent(id)}${suffix}`);
}

export async function deactivateStudent(
  id: string,
  schoolId?: string | null,
): Promise<StudentResponse> {
  const qs = toSearch(schoolParams(schoolId));
  const suffix = qs ? `?${qs}` : "";
  return apiRequest<StudentResponse>(
    `/api/v1/students/${encodeURIComponent(id)}/deactivate${suffix}`,
    { method: "POST" },
  );
}

export async function reactivateStudent(
  id: string,
  schoolId?: string | null,
): Promise<StudentResponse> {
  const qs = toSearch(schoolParams(schoolId));
  const suffix = qs ? `?${qs}` : "";
  return apiRequest<StudentResponse>(
    `/api/v1/students/${encodeURIComponent(id)}/reactivate${suffix}`,
    { method: "POST" },
  );
}

/** Enfants liés au parent connecté (`Student.guardians`). */
export async function listMyChildren(
  schoolId?: string | null,
): Promise<StudentResponse[]> {
  const qs = toSearch(schoolParams(schoolId));
  const suffix = qs ? `?${qs}` : "";
  return apiRequest<StudentResponse[]>(`/api/v1/students/my-children${suffix}`);
}

export async function listEnrollmentsByStudent(
  studentId: string,
  schoolId?: string | null,
): Promise<EnrollmentResponse[]> {
  const qs = toSearch(schoolParams(schoolId));
  const suffix = qs ? `?${qs}` : "";
  return apiRequest<EnrollmentResponse[]>(
    `/api/v1/enrollments/by-student/${encodeURIComponent(studentId)}${suffix}`,
  );
}

export async function listEnrollments(options: {
  page?: number;
  size?: number;
  academicYearId?: string | null;
  classId?: string | null;
  status?: string | null;
  schoolId?: string | null;
} = {}): Promise<PageResponse<EnrollmentResponse>> {
  const qs = toSearch({
    page: options.page ?? 0,
    size: options.size ?? 100,
    academicYearId: options.academicYearId ?? null,
    classId: options.classId ?? null,
    status: options.status ?? null,
    ...schoolParams(options.schoolId),
  });
  return apiRequest<PageResponse<EnrollmentResponse>>(`/api/v1/enrollments?${qs}`);
}

export type CreateEnrollmentPayload = {
  studentId: string;
  academicYearId: string;
  classId: string;
  levelId: string;
  rollNumber?: number | null;
  repeater?: boolean;
  newStudent?: boolean;
  enrolledOn?: string | null;
  previousSchool?: string | null;
  schoolId?: string | null;
};

export type UpdateEnrollmentPayload = {
  classId: string;
  levelId: string;
  rollNumber?: number | null;
  repeater?: boolean;
  newStudent?: boolean;
  status?: string;
  enrolledOn?: string | null;
  leftOn?: string | null;
  previousSchool?: string | null;
};

export async function createEnrollment(
  payload: CreateEnrollmentPayload,
): Promise<EnrollmentResponse> {
  return apiRequest<EnrollmentResponse>("/api/v1/enrollments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateEnrollment(
  id: string,
  payload: UpdateEnrollmentPayload,
  schoolId?: string | null,
): Promise<EnrollmentResponse> {
  const qs = toSearch(schoolParams(schoolId));
  return apiRequest<EnrollmentResponse>(`/api/v1/enrollments/${id}${qs ? `?${qs}` : ""}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}
