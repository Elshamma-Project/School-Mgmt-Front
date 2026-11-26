"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AtSign,
  Cake,
  Flag,
  GraduationCap,
  Hash,
  IdCard,
  MapPin,
  Phone,
  Power,
  PowerOff,
  School,
  TrendingUp,
  Users,
  Wallet,
  Banknote,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { StaffSexMark } from "@/components/staff/staff-sex-mark";
import { StudentFeePaymentDialog } from "@/components/students/student-fee-payment-dialog";
import { StudentSchoolPhoto } from "@/components/students/student-school-photo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailRow } from "@/components/ui/detail-row";
import { EmptyState } from "@/components/ui/empty-state";
import { GroupedList, GroupedListItem } from "@/components/ui/grouped-list";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { useRouter } from "@/i18n/navigation";
import {
  listClassSubjects,
  listSubjects,
  localizedLabel,
} from "@/lib/api/academic";
import {
  getFeesAccess,
  getStudentFeeAccount,
  type SolvencyStatus,
  type StudentFeeAccountResponse,
} from "@/lib/api/fees";
import {
  listStudentSequenceMarks,
  type SequenceMarkSummaryDto,
} from "@/lib/api/grading";
import {
  listReportCardsForStudent,
  type ReportCardSummaryResponse,
} from "@/lib/api/reporting";
import { getMySchool } from "@/lib/api/school";
import {
  deactivateStudent,
  getGuardian,
  getStudent,
  getStudentAcademicRecord,
  reactivateStudent,
  type GuardianResponse,
  type StudentResponse,
  type StudentYearRecordResponse,
} from "@/lib/api/student";
import { userHasCapability } from "@/lib/auth/permissions";
import { getRoleHomePath } from "@/lib/auth/workspaces";
import { ageFromDateOfBirth } from "@/lib/students/age";
import { openStudentSchoolIdCardPrint } from "@/lib/students/school-id-card";
import { studentListPath } from "@/lib/students/routes";
import { notify } from "@/lib/ui/notify";
import { cn } from "@/lib/utils/cn";
import { useAuthStore } from "@/stores/auth-store";
import { usePageHeadingStore } from "@/stores/page-heading-store";
import { ApiError, isAuthFailure } from "@/types/api";
import { primaryRole } from "@/types/auth";

type StudentDetailViewProps = {
  id: string;
};

type Punctuality = "ON_TIME" | "LATE" | "UNPAID" | "NA";

type FeeHistoryRow = {
  academicYearId: string;
  yearLabel: string;
  solvency: SolvencyStatus;
  classLabel: string | null;
  items: Array<{
    key: string;
    label: string;
    dueDate: string | null;
    paidAt: string | null;
    punctuality: Punctuality;
  }>;
};

type GradeRow = {
  classSubjectId: string;
  subjectLabel: string;
  bySession: Record<number, SequenceMarkSummaryDto | undefined>;
};

function toNumber(value: string | number | null | undefined): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function formatDate(iso: string | null | undefined, locale: string): string {
  if (!iso) return "—";
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

function formatInstantDate(iso: string | null | undefined, locale: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Douala",
  }).format(d);
}

function doualaDateFromInstant(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Douala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function analyzePunctuality(
  dueDate: string | null,
  settled: boolean,
  paidAt: string | null,
): Punctuality {
  if (!settled) return "UNPAID";
  if (!paidAt || !dueDate) return "ON_TIME";
  const paidDay = doualaDateFromInstant(paidAt);
  return paidDay <= dueDate ? "ON_TIME" : "LATE";
}

function earliestPaymentAt(
  account: StudentFeeAccountResponse,
  kind: "ENROLLMENT" | "INSTALLMENT",
  installmentIndex: number | null,
): string | null {
  const matches = account.payments
    .filter(
      (p) =>
        p.status === "RECORDED" &&
        p.kind === kind &&
        (kind === "ENROLLMENT" ? p.installmentIndex == null : p.installmentIndex === installmentIndex),
    )
    .map((p) => p.paidAt)
    .sort();
  return matches[0] ?? null;
}

function solvencyTone(status: SolvencyStatus): "success" | "warning" | "danger" | "neutral" {
  if (status === "SOLVENT") return "success";
  if (status === "PENDING") return "warning";
  if (status === "INSOLVENT") return "danger";
  return "neutral";
}

function AverageEvolutionChart({
  points,
  emptyLabel,
  ariaLabel,
}: {
  points: Array<{ label: string; value: number }>;
  emptyLabel: string;
  ariaLabel: string;
}) {
  if (points.length === 0) {
    return (
      <p className="px-1 py-3 text-[var(--text-subhead)] text-[var(--ios-secondary-label)]">
        {emptyLabel}
      </p>
    );
  }

  const width = 560;
  const height = 160;
  const padX = 28;
  const padY = 18;
  const values = points.map((p) => p.value);
  const min = Math.min(0, ...values);
  const max = Math.max(20, ...values);
  const span = Math.max(max - min, 1);

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (i * (width - padX * 2)) / (points.length - 1);
    const y = height - padY - ((p.value - min) / span) * (height - padY * 2);
    return { ...p, x, y };
  });

  const path = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(" ");

  return (
    <div className="w-full overflow-x-auto px-1 pb-1 pt-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[160px] w-full min-w-[280px]"
        role="img"
        aria-label={ariaLabel}
      >
        {[0, 5, 10, 15, 20].map((tick) => {
          const y = height - padY - ((tick - min) / span) * (height - padY * 2);
          return (
            <g key={tick}>
              <line
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                stroke="var(--ios-separator)"
                strokeWidth="1"
              />
              <text
                x={8}
                y={y + 3}
                fontSize="9"
                fill="var(--ios-secondary-label)"
              >
                {tick}
              </text>
            </g>
          );
        })}
        <path
          d={path}
          fill="none"
          stroke="var(--ios-blue)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {coords.map((c) => (
          <g key={c.label}>
            <circle cx={c.x} cy={c.y} r="4" fill="var(--ios-blue)" />
            <text
              x={c.x}
              y={height - 4}
              textAnchor="middle"
              fontSize="9"
              fill="var(--ios-secondary-label)"
            >
              {c.label}
            </text>
            <text
              x={c.x}
              y={c.y - 8}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="var(--ios-label)"
            >
              {c.value.toFixed(2)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function StudentDetailView({ id }: StudentDetailViewProps) {
  const t = useTranslations("students");
  const tCommon = useTranslations("common");
  const tNav = useTranslations("nav");
  const locale = useLocale();
  const router = useRouter();
  const schoolId = useAuthStore((s) => s.user?.schoolId);
  const user = useAuthStore((s) => s.user);
  const role = primaryRole(user);
  const workspaceHome = role ? getRoleHomePath(role) : "/administration";
  const canManage = userHasCapability(user?.roles, "manageStudents");
  const setCrumbs = usePageHeadingStore((s) => s.setCrumbs);
  const setBackHref = usePageHeadingStore((s) => s.setBackHref);
  const clearOverride = usePageHeadingStore((s) => s.clearOverride);

  const listHref = studentListPath(workspaceHome);

  const [student, setStudent] = useState<StudentResponse | null>(null);
  const [years, setYears] = useState<StudentYearRecordResponse[]>([]);
  const [reportCards, setReportCards] = useState<ReportCardSummaryResponse[]>([]);
  const [feeAccounts, setFeeAccounts] = useState<StudentFeeAccountResponse[]>([]);
  const [guardians, setGuardians] = useState<
    Array<{ link: StudentResponse["guardians"][number]; profile: GuardianResponse | null }>
  >([]);
  const [marks, setMarks] = useState<SequenceMarkSummaryDto[]>([]);
  const [subjectByClassSubject, setSubjectByClassSubject] = useState<Record<string, string>>({});
  const [selectedYearId, setSelectedYearId] = useState<string>("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [gradesLoading, setGradesLoading] = useState(false);
  const [cardBusy, setCardBusy] = useState(false);
  const [pendingKind, setPendingKind] = useState<"deactivate" | "reactivate" | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [canRecordPayments, setCanRecordPayments] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<
    "ENROLLMENT" | `INSTALLMENT:${number}` | null
  >(null);

  const applyCrumbs = useCallback(
    (fullName?: string | null) => {
      setCrumbs([
        { label: tNav("students"), href: listHref },
        ...(fullName?.trim() ? [{ label: fullName.trim() }] : []),
      ]);
    },
    [listHref, setCrumbs, tNav],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setBackHref(listHref);
    applyCrumbs();
    try {
      const next = await getStudent(id, schoolId);
      setStudent(next);
      applyCrumbs(next.fullName);

      const [record, cards, feesAccess] = await Promise.all([
        getStudentAcademicRecord(id, schoolId).catch(() => ({
          studentId: id,
          schoolId: next.schoolId,
          years: [] as StudentYearRecordResponse[],
        })),
        listReportCardsForStudent(id, { schoolId }).catch(
          () => [] as ReportCardSummaryResponse[],
        ),
        getFeesAccess(schoolId).catch(() => ({
          canRead: false,
          canManageSchedules: false,
          canRecordPayments: false,
        })),
      ]);
      setCanRecordPayments(Boolean(feesAccess.canRecordPayments));

      const sortedYears = [...record.years].sort((a, b) =>
        (a.enrolledOn || a.academicYearLabel || "").localeCompare(
          b.enrolledOn || b.academicYearLabel || "",
        ),
      );
      setYears(sortedYears);
      setReportCards(cards);
      setSelectedYearId((prev) => {
        if (prev && sortedYears.some((y) => y.academicYearId === prev)) return prev;
        return sortedYears[sortedYears.length - 1]?.academicYearId ?? "";
      });

      const accounts = await Promise.all(
        sortedYears.map(async (year) => {
          try {
            return await getStudentFeeAccount({
              studentId: id,
              academicYearId: year.academicYearId,
              schoolId,
            });
          } catch {
            return null;
          }
        }),
      );
      setFeeAccounts(accounts.filter((a): a is StudentFeeAccountResponse => Boolean(a)));

      const guardianRows = await Promise.all(
        next.guardians.map(async (link) => {
          try {
            const profile = await getGuardian(link.guardianId, schoolId);
            return { link, profile };
          } catch {
            return { link, profile: null };
          }
        }),
      );
      setGuardians(guardianRows);
    } catch (error) {
      if (isAuthFailure(error)) return;
      setStudent(null);
      setYears([]);
      setReportCards([]);
      setFeeAccounts([]);
      setGuardians([]);
      setCanRecordPayments(false);
      applyCrumbs();
      if (error instanceof ApiError) notify.error(error.message);
      else notify.error(t("loadError"));
    } finally {
      setLoading(false);
    }
  }, [applyCrumbs, id, listHref, schoolId, setBackHref, t]);

  const reloadFees = useCallback(async () => {
    if (!student || years.length === 0) return;
    const accounts = await Promise.all(
      years.map(async (year) => {
        try {
          return await getStudentFeeAccount({
            studentId: student.id,
            academicYearId: year.academicYearId,
            schoolId,
          });
        } catch {
          return null;
        }
      }),
    );
    setFeeAccounts(accounts.filter((a): a is StudentFeeAccountResponse => Boolean(a)));
  }, [schoolId, student, years]);

  useEffect(() => {
    void load();
    return () => clearOverride();
  }, [clearOverride, load]);

  useEffect(() => {
    if (!student || !selectedYearId) {
      setMarks([]);
      setSubjectByClassSubject({});
      return;
    }
    let cancelled = false;
    setGradesLoading(true);
    void (async () => {
      try {
        const [markRows, subjectsPage] = await Promise.all([
          listStudentSequenceMarks({
            studentId: student.id,
            academicYearId: selectedYearId,
            schoolId,
          }),
          listSubjects({ page: 0, size: 200, active: true, schoolId }),
        ]);
        if (cancelled) return;
        setMarks(markRows);

        const classIds = [...new Set(markRows.map((m) => m.classId))];
        const subjectById = new Map(subjectsPage.content.map((s) => [s.id, s]));
        const subjectMap: Record<string, string> = {};
        await Promise.all(
          classIds.map(async (classId) => {
            try {
              const page = await listClassSubjects({
                classId,
                page: 0,
                size: 100,
                active: true,
                schoolId,
              });
              for (const cs of page.content) {
                const subj = subjectById.get(cs.subjectId);
                subjectMap[cs.id] = subj
                  ? localizedLabel(subj.name, locale)
                  : cs.subjectId;
              }
            } catch {
              /* libellés optionnels */
            }
          }),
        );
        if (!cancelled) setSubjectByClassSubject(subjectMap);
      } catch (error) {
        if (isAuthFailure(error)) return;
        if (!cancelled) {
          setMarks([]);
          setSubjectByClassSubject({});
        }
      } finally {
        if (!cancelled) setGradesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locale, schoolId, selectedYearId, student]);

  async function confirmAction() {
    if (!student || !pendingKind) return;
    setActionBusy(true);
    try {
      const next =
        pendingKind === "deactivate"
          ? await deactivateStudent(student.id, schoolId)
          : await reactivateStudent(student.id, schoolId);
      setStudent(next);
      applyCrumbs(next.fullName);
      setPendingKind(null);
      notify.success(pendingKind === "deactivate" ? t("deactivated") : t("reactivated"));
    } catch (error) {
      if (isAuthFailure(error)) return;
      if (error instanceof ApiError) notify.error(error.message);
      else notify.error(t("actionError"));
    } finally {
      setActionBusy(false);
    }
  }

  const currentYear = years[years.length - 1] ?? null;
  const currentFee = useMemo(
    () =>
      feeAccounts.find((a) => a.academicYearId === (currentYear?.academicYearId ?? "")) ??
      null,
    [currentYear?.academicYearId, feeAccounts],
  );

  const feeHistory = useMemo((): FeeHistoryRow[] => {
    return years.map((year) => {
      const account = feeAccounts.find((a) => a.academicYearId === year.academicYearId);
      if (!account || account.solvency === "NOT_APPLICABLE") {
        return {
          academicYearId: year.academicYearId,
          yearLabel: year.academicYearLabel || year.academicYearId,
          solvency: account?.solvency ?? "NOT_APPLICABLE",
          classLabel: year.className,
          items: [],
        };
      }
      const items: FeeHistoryRow["items"] = [];
      if (account.enrollmentFeeDue != null) {
        const paidAt = earliestPaymentAt(account, "ENROLLMENT", null);
        const due = toNumber(account.enrollmentFeeDue) ?? 0;
        const paid = toNumber(account.enrollmentFeePaid) ?? 0;
        const settled = paid >= due;
        items.push({
          key: "enrollment",
          label: t("detail.feeEnrollment"),
          dueDate: null,
          paidAt,
          punctuality: analyzePunctuality(null, settled, paidAt),
        });
      }
      for (const inst of account.installments) {
        const paidAt = earliestPaymentAt(account, "INSTALLMENT", inst.index);
        items.push({
          key: `i-${inst.index}`,
          label: t("detail.feeInstallment", { index: inst.index }),
          dueDate: inst.dueDate,
          paidAt,
          punctuality: analyzePunctuality(inst.dueDate, inst.settled, paidAt),
        });
      }
      return {
        academicYearId: year.academicYearId,
        yearLabel: year.academicYearLabel || year.academicYearId,
        solvency: account.solvency,
        classLabel: account.classLabel || year.className,
        items,
      };
    });
  }, [feeAccounts, t, years]);

  const annualSeries = useMemo(() => {
    const annual = reportCards
      .filter((c) => (c.periodType || "").toUpperCase() === "ANNUAL")
      .filter((c) => toNumber(c.average) != null)
      .sort((a, b) => a.academicYearId.localeCompare(b.academicYearId));
    return annual.map((card) => {
      const year = years.find((y) => y.academicYearId === card.academicYearId);
      return {
        label: year?.academicYearLabel?.replace(/^20/, "") || card.academicYearId.slice(-4),
        value: toNumber(card.average)!,
      };
    });
  }, [reportCards, years]);

  const sessions = useMemo(() => {
    const set = new Set(marks.map((m) => m.sessionNumber));
    return [...set].sort((a, b) => a - b);
  }, [marks]);

  const gradeRows = useMemo((): GradeRow[] => {
    const map = new Map<string, GradeRow>();
    for (const mark of marks) {
      let row = map.get(mark.classSubjectId);
      if (!row) {
        row = {
          classSubjectId: mark.classSubjectId,
          subjectLabel:
            subjectByClassSubject[mark.classSubjectId] || t("detail.unknownSubject"),
          bySession: {},
        };
        map.set(mark.classSubjectId, row);
      }
      row.bySession[mark.sessionNumber] = mark;
    }
    return [...map.values()].sort((a, b) =>
      a.subjectLabel.localeCompare(b.subjectLabel, locale),
    );
  }, [locale, marks, subjectByClassSubject, t]);

  const yearCards = useMemo(
    () => reportCards.filter((c) => c.academicYearId === selectedYearId),
    [reportCards, selectedYearId],
  );

  async function downloadSchoolCard() {
    if (!student) return;
    setCardBusy(true);
    try {
      const school = await getMySchool(schoolId).catch(() => null);
      const schoolName = school
        ? localizedLabel(school.name, locale).trim()
        : "";
      await openStudentSchoolIdCardPrint({
        schoolName: schoolName || t("detail.schoolCardSchoolFallback"),
        fullName: student.fullName,
        matricule: student.matricule,
        className: currentYear?.className || t("noClass"),
        academicYearLabel: currentYear?.academicYearLabel || "—",
        sexLabel: student.sex ? t(`sex.${student.sex}`) : t("sexUndefined"),
        dateOfBirth: formatDate(student.dateOfBirth, locale),
        nationality: student.nationality || "—",
        photoDataUrl: null,
        photoObjectUrl: photoUrl,
        generatedLabel: t("detail.schoolCardGenerated", {
          date: formatInstantDate(new Date().toISOString(), locale),
        }),
        title: t("detail.schoolCardTitle"),
        labels: {
          matricule: t("columns.matricule"),
          className: t("columns.class"),
          year: t("columns.year"),
          sex: t("columns.sex"),
          birth: t("detail.dateOfBirth"),
          nationality: t("detail.nationality"),
        },
      });
    } catch (error) {
      if (error instanceof Error && error.message === "POPUP_BLOCKED") {
        notify.error(t("detail.schoolCardPopupBlocked"));
      } else {
        notify.error(t("detail.schoolCardError"));
      }
    } finally {
      setCardBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6 slide-up">
        <div className="mx-auto flex w-full max-w-[560px] flex-col items-center">
          <Skeleton className="size-20 rounded-full" />
          <Skeleton className="mt-4 h-28 w-full rounded-[var(--radius-md)]" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-48 w-full rounded-[var(--radius-md)]" />
          <Skeleton className="h-48 w-full rounded-[var(--radius-md)]" />
        </div>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="space-y-4 slide-up">
        <EmptyState
          title={t("detailNotFoundTitle")}
          description={t("detailNotFoundDescription")}
          action={
            <Button type="button" onClick={() => router.push(listHref)}>
              {t("backToList")}
            </Button>
          }
        />
      </div>
    );
  }

  const email = student.contact.email?.trim() || null;
  const phone = student.contact.phones[0]?.trim() || null;
  const age =
    typeof student.age === "number" && Number.isFinite(student.age)
      ? student.age
      : ageFromDateOfBirth(student.dateOfBirth);
  const currentSolvency = currentFee?.solvency ?? "NOT_APPLICABLE";

  return (
    <div className="space-y-6 slide-up">
      <section className="mx-auto flex w-full max-w-[560px] flex-col items-center text-center">
        <StudentSchoolPhoto
          studentId={student.id}
          name={student.fullName}
          hasPhoto={student.hasSchoolPhoto}
          active={student.active}
          schoolId={student.schoolId}
          size="lg"
          onUrlChange={setPhotoUrl}
        />
        <div className="mt-4 w-full overflow-hidden rounded-[var(--radius-md)] bg-[var(--ios-card)] shadow-[var(--ios-shadow)]">
          <div className="px-5 pb-3 pt-5">
            <h2 className="text-[var(--text-title2)] font-semibold tracking-[-0.02em] text-[var(--ios-label)]">
              {student.fullName}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
              <p className="truncate text-[var(--text-footnote)] text-[var(--ios-secondary-label)]">
                {student.matricule
                  ? `${t("columns.matricule")} · ${student.matricule}`
                  : t("noMatricule")}
              </p>
              <StaffSexMark
                sex={student.sex}
                label={student.sex ? t(`sexShort.${student.sex}`) : undefined}
                undefinedLabel={t("sexUndefined")}
              />
              <p className="text-[var(--text-footnote)] text-[var(--ios-secondary-label)]">
                {age != null ? t("ageYears", { age }) : t("ageUnknown")}
              </p>
            </div>
            {currentYear?.className ? (
              <p className="mt-2 text-[var(--text-subhead)] text-[var(--ios-secondary-label)]">
                {currentYear.className}
                {currentYear.academicYearLabel ? ` · ${currentYear.academicYearLabel}` : ""}
              </p>
            ) : null}
          </div>
          <div className="mx-5 border-t border-[var(--ios-separator)]" />
          <div className="flex flex-wrap items-center justify-center gap-2 px-5 py-3.5">
            <Badge tone={student.active ? "success" : "neutral"} className="gap-1.5 pl-1.5">
              <span className="size-1.5 shrink-0 rounded-full bg-current opacity-90" aria-hidden />
              {student.active ? t("statusActive") : t("inactive")}
            </Badge>
            <Badge tone={solvencyTone(currentSolvency)} className="gap-1.5 pl-1.5">
              <Wallet className="size-3 stroke-[2]" aria-hidden />
              {t(`solvency.${currentSolvency}`)}
            </Badge>
            {currentYear?.repeater ? (
              <Badge tone="warning">{t("detail.repeater")}</Badge>
            ) : null}
          </div>
        </div>

        <div className="mt-3 flex w-full flex-wrap justify-center gap-2">
          <Button
            type="button"
            size="sm"
            leadingIcon={<IdCard className="size-3.5 stroke-[1.75]" aria-hidden />}
            loading={cardBusy}
            onClick={() => void downloadSchoolCard()}
          >
            {t("detail.downloadSchoolCard")}
          </Button>
          {canManage ? (
            student.active ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leadingIcon={<PowerOff className="size-3.5 stroke-[1.75]" aria-hidden />}
                onClick={() => setPendingKind("deactivate")}
              >
                {t("actionDeactivate")}
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                leadingIcon={<Power className="size-3.5 stroke-[1.75]" aria-hidden />}
                onClick={() => setPendingKind("reactivate")}
              >
                {t("actionReactivate")}
              </Button>
            )
          ) : null}
        </div>
      </section>

      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
        <GroupedList className="h-full min-h-0" header={t("detail.personalSection")}>
          <GroupedListItem>
            <DetailRow
              label={t("detail.dateOfBirth")}
              value={formatDate(student.dateOfBirth, locale)}
              icon={<Cake className="size-4 stroke-[1.75]" />}
            />
          </GroupedListItem>
          <GroupedListItem>
            <DetailRow
              label={t("detail.placeOfBirth")}
              value={student.placeOfBirth?.trim() || "—"}
              icon={<MapPin className="size-4 stroke-[1.75]" />}
              stacked
            />
          </GroupedListItem>
          <GroupedListItem>
            <DetailRow
              label={t("detail.nationality")}
              value={student.nationality?.trim() || "—"}
              icon={<Flag className="size-4 stroke-[1.75]" />}
            />
          </GroupedListItem>
          <GroupedListItem>
            <DetailRow
              label={t("columns.matricule")}
              value={student.matricule || "—"}
              icon={<Hash className="size-4 stroke-[1.75]" />}
            />
          </GroupedListItem>
        </GroupedList>

        <GroupedList className="h-full min-h-0" header={t("detailContactSection")}>
          <GroupedListItem>
            <DetailRow
              label={t("columns.email")}
              value={email ?? t("noContact")}
              icon={<AtSign className="size-4 stroke-[1.75]" />}
              stacked
            />
          </GroupedListItem>
          <GroupedListItem>
            <DetailRow
              label={t("columns.phone")}
              value={phone ?? t("noContact")}
              icon={<Phone className="size-4 stroke-[1.75]" />}
            />
          </GroupedListItem>
          <GroupedListItem>
            <DetailRow
              label={t("detail.address")}
              value={
                [student.contact.address, student.contact.city].filter(Boolean).join(", ") ||
                "—"
              }
              icon={<MapPin className="size-4 stroke-[1.75]" />}
              stacked
            />
          </GroupedListItem>
        </GroupedList>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
        <GroupedList header={t("detail.photoSection")}>
          <GroupedListItem className="block py-4">
            <div className="flex items-center gap-4">
              <StudentSchoolPhoto
                studentId={student.id}
                name={student.fullName}
                hasPhoto={student.hasSchoolPhoto}
                active={student.active}
                schoolId={student.schoolId}
                size="card"
              />
              <div className="min-w-0">
                <p className="text-[var(--text-body)] font-medium text-[var(--ios-label)]">
                  {student.hasSchoolPhoto
                    ? t("detail.photoPresent")
                    : t("detail.photoMissing")}
                </p>
                <p className="mt-1 text-[var(--text-footnote)] text-[var(--ios-secondary-label)]">
                  {t("detail.photoHint")}
                </p>
              </div>
            </div>
          </GroupedListItem>
        </GroupedList>

        <GroupedList header={t("detail.guardiansSection")}>
          {guardians.length === 0 ? (
            <GroupedListItem className="block py-3">
              <p className="text-[var(--text-subhead)] text-[var(--ios-secondary-label)]">
                {t("detail.guardiansEmpty")}
              </p>
            </GroupedListItem>
          ) : (
            guardians.map(({ link, profile }) => (
              <GroupedListItem key={link.guardianId}>
                <DetailRow
                  label={
                    profile?.fullName ||
                    t(`detail.relationship.${link.relationship}`)
                  }
                  value={`${t(`detail.relationship.${link.relationship}`)}${
                    link.primary ? ` · ${t("detail.primaryGuardian")}` : ""
                  }`}
                  icon={<Users className="size-4 stroke-[1.75]" />}
                  stacked
                />
              </GroupedListItem>
            ))
          )}
        </GroupedList>
      </div>

      <GroupedList
        header={t("detail.pathSection")}
        footer={
          years.length > 0 ? t("detail.pathCount", { count: years.length }) : undefined
        }
      >
        {years.length === 0 ? (
          <GroupedListItem className="block py-3">
            <p className="text-[var(--text-subhead)] text-[var(--ios-secondary-label)]">
              {t("detail.pathEmpty")}
            </p>
          </GroupedListItem>
        ) : (
          years.map((year, index) => (
            <GroupedListItem key={year.enrollmentId} className="block py-3">
              <div className="flex w-full gap-3">
                <span className="mt-0.5 inline-flex shrink-0 text-[var(--ios-secondary-label)]">
                  <School className="size-4 stroke-[1.75]" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[var(--text-body)] font-medium text-[var(--ios-label)]">
                      {year.className || year.classId}
                    </p>
                    {index === years.length - 1 ? (
                      <Badge tone="blue">{t("detail.currentYear")}</Badge>
                    ) : null}
                    {year.repeater ? (
                      <Badge tone="warning">{t("detail.repeater")}</Badge>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-[var(--text-footnote)] text-[var(--ios-secondary-label)]">
                    {[
                      year.academicYearLabel,
                      year.levelCode,
                      year.rollNumber != null
                        ? t("detail.rollNumber", { n: year.rollNumber })
                        : null,
                      year.status,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--ios-tertiary-label)]">
                    {t("detail.enrolledOn", {
                      date: formatDate(year.enrolledOn, locale),
                    })}
                    {year.leftOn
                      ? ` · ${t("detail.leftOn", { date: formatDate(year.leftOn, locale) })}`
                      : ""}
                  </p>
                </div>
              </div>
            </GroupedListItem>
          ))
        )}
      </GroupedList>

      <GroupedList
        header={t("detail.averagesSection")}
        footer={t("detail.averagesHint")}
      >
        <GroupedListItem className="block py-2">
          <div className="mb-1 flex items-center gap-2 px-1 text-[var(--ios-secondary-label)]">
            <TrendingUp className="size-4 stroke-[1.75]" aria-hidden />
            <span className="text-[var(--text-footnote)] font-medium">
              {t("detail.averagesTitle")}
            </span>
          </div>
          <AverageEvolutionChart
            points={annualSeries}
            emptyLabel={t("detail.averagesEmpty")}
            ariaLabel={t("detail.averagesAria")}
          />
        </GroupedListItem>
      </GroupedList>

      <GroupedList header={t("detail.gradesSection")}>
        <GroupedListItem className="block space-y-3 py-3">
          {years.length > 0 ? (
            <SegmentedControl
              value={selectedYearId}
              onChange={setSelectedYearId}
              ariaLabel={t("detail.gradesYearPicker")}
              className="w-full overflow-x-auto"
              options={years.map((y) => ({
                value: y.academicYearId,
                label: y.academicYearLabel || y.academicYearId.slice(-7),
              }))}
            />
          ) : null}

          {yearCards.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {yearCards.map((card) => (
                <Badge
                  key={card.id}
                  tone={card.status === "PUBLISHED" ? "success" : "neutral"}
                >
                  {(card.periodType || "").toUpperCase() === "ANNUAL"
                    ? t("detail.bulletinAnnual")
                    : t("detail.bulletinPeriod", {
                        type: card.periodType,
                        n: card.periodNumber ?? "—",
                      })}
                  {toNumber(card.average) != null
                    ? ` · ${toNumber(card.average)!.toFixed(2)}`
                    : ""}
                  {card.rank != null ? ` · #${card.rank}` : ""}
                </Badge>
              ))}
            </div>
          ) : null}

          {gradesLoading ? (
            <div className="space-y-2 py-2">
              <Skeleton className="h-3 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : gradeRows.length === 0 ? (
            <p className="text-[var(--text-subhead)] text-[var(--ios-secondary-label)]">
              {t("detail.gradesEmpty")}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--ios-separator)]/60">
              <table className="w-full min-w-[480px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--ios-separator)] bg-[color-mix(in_srgb,var(--ios-fill)_42%,var(--ios-card))]">
                    <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
                      {t("detail.subject")}
                    </th>
                    {sessions.map((s) => (
                      <th
                        key={s}
                        className="px-2 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]"
                      >
                        S{s}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {gradeRows.map((row, index) => (
                    <tr
                      key={row.classSubjectId}
                      className={cn(
                        "border-b border-[var(--ios-separator)]/55 last:border-b-0",
                        index % 2 === 1 &&
                          "bg-[color-mix(in_srgb,var(--ios-fill)_22%,transparent)]",
                      )}
                    >
                      <td className="px-3 py-2 text-[12px] font-medium text-[var(--ios-label)]">
                        {row.subjectLabel}
                      </td>
                      {sessions.map((s) => {
                        const mark = row.bySession[s];
                        const value = toNumber(mark?.value ?? null);
                        return (
                          <td
                            key={s}
                            className="px-2 py-2 text-center text-[12px] tabular-nums text-[var(--ios-label)]"
                          >
                            {mark?.status === "PENDING" || value == null
                              ? "—"
                              : value.toFixed(2)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GroupedListItem>
      </GroupedList>

      <GroupedList header={t("detail.feesSection")} footer={t("detail.feesHint")}>
        <GroupedListItem className="block space-y-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <GraduationCap className="size-4 text-[var(--ios-secondary-label)]" aria-hidden />
            <span className="text-[var(--text-subhead)] text-[var(--ios-secondary-label)]">
              {t("detail.feesCurrent")}
            </span>
            <Badge tone={solvencyTone(currentSolvency)}>
              {t(`solvency.${currentSolvency}`)}
            </Badge>
            {currentFee?.classLabel ? (
              <span className="text-[11px] text-[var(--ios-secondary-label)]">
                {currentFee.classLabel}
                {currentFee.currency ? ` · ${currentFee.currency}` : ""}
              </span>
            ) : null}
            {canRecordPayments && currentYear ? (
              <Button
                type="button"
                size="sm"
                className="ml-auto"
                leadingIcon={<Banknote className="size-3.5 stroke-[1.75]" aria-hidden />}
                onClick={() => {
                  setPaymentTarget(null);
                  setPaymentOpen(true);
                }}
              >
                {t("detail.recordPayment")}
              </Button>
            ) : null}
          </div>

          {feeHistory.length === 0 ? (
            <p className="text-[var(--text-subhead)] text-[var(--ios-secondary-label)]">
              {t("detail.feesEmpty")}
            </p>
          ) : (
            <div className="space-y-3">
              {feeHistory.map((row) => (
                <div
                  key={row.academicYearId}
                  className="rounded-[var(--radius-md)] border border-[var(--ios-separator)]/60 p-3"
                >
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <p className="text-[13px] font-semibold text-[var(--ios-label)]">
                      {row.yearLabel}
                    </p>
                    <Badge tone={solvencyTone(row.solvency)}>
                      {t(`solvency.${row.solvency}`)}
                    </Badge>
                    {row.classLabel ? (
                      <span className="text-[11px] text-[var(--ios-secondary-label)]">
                        {row.classLabel}
                      </span>
                    ) : null}
                  </div>
                  {row.items.length === 0 ? (
                    <p className="text-[12px] text-[var(--ios-secondary-label)]">
                      {t("detail.feesNoSchedule")}
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {row.items.map((item) => (
                        <li
                          key={item.key}
                          className="flex flex-wrap items-center justify-between gap-2 text-[12px]"
                        >
                          <span className="text-[var(--ios-label)]">{item.label}</span>
                          <span className="flex flex-wrap items-center gap-2">
                            {item.dueDate ? (
                              <span className="text-[var(--ios-secondary-label)]">
                                {t("detail.dueOn", {
                                  date: formatDate(item.dueDate, locale),
                                })}
                              </span>
                            ) : null}
                            <Badge
                              tone={
                                item.punctuality === "ON_TIME"
                                  ? "success"
                                  : item.punctuality === "LATE"
                                    ? "warning"
                                    : item.punctuality === "UNPAID"
                                      ? "danger"
                                      : "neutral"
                              }
                            >
                              {t(`detail.punctuality.${item.punctuality}`)}
                            </Badge>
                            {item.paidAt ? (
                              <span className="text-[11px] text-[var(--ios-secondary-label)]">
                                {formatInstantDate(item.paidAt, locale)}
                              </span>
                            ) : null}
                            {canRecordPayments &&
                            row.academicYearId === currentYear?.academicYearId &&
                            item.punctuality === "UNPAID" ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setPaymentTarget(
                                    item.key === "enrollment"
                                      ? "ENROLLMENT"
                                      : (`INSTALLMENT:${item.key.replace("i-", "")}` as `INSTALLMENT:${number}`),
                                  );
                                  setPaymentOpen(true);
                                }}
                              >
                                {t("detail.markPaid")}
                              </Button>
                            ) : null}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </GroupedListItem>
      </GroupedList>

      {currentYear ? (
        <StudentFeePaymentDialog
          open={paymentOpen}
          onOpenChange={setPaymentOpen}
          studentId={student.id}
          academicYearId={currentYear.academicYearId}
          schoolId={schoolId}
          account={currentFee}
          initialTarget={paymentTarget}
          onRecorded={() => {
            void reloadFees();
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingKind)}
        onOpenChange={(open) => {
          if (!open && !actionBusy) setPendingKind(null);
        }}
        title={
          pendingKind === "deactivate"
            ? t("deactivateConfirmTitle")
            : t("reactivateConfirmTitle")
        }
        description={
          pendingKind === "deactivate"
            ? t("deactivateConfirmDescription", { name: student.fullName })
            : t("reactivateConfirmDescription", { name: student.fullName })
        }
        confirmLabel={
          pendingKind === "deactivate" ? t("actionDeactivate") : t("actionReactivate")
        }
        cancelLabel={tCommon("cancel")}
        tone={pendingKind === "deactivate" ? "destructive" : "default"}
        onConfirm={() => {
          if (!actionBusy) void confirmAction();
        }}
      />
    </div>
  );
}
