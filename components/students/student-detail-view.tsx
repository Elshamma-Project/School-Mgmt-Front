"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AtSign,
  Cake,
  Camera,
  FileText,
  Flag,
  GraduationCap,
  Hash,
  IdCard,
  KeyRound,
  Mail,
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
import {
  StudentSchoolPhoto,
  type StudentSchoolPhotoHandle,
} from "@/components/students/student-school-photo";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailRow } from "@/components/ui/detail-row";
import { EmptyState } from "@/components/ui/empty-state";
import { GroupedList, GroupedListItem } from "@/components/ui/grouped-list";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { useRouter } from "@/i18n/navigation";
import { localizedLabel } from "@/lib/api/academic";
import {
  getFeesAccess,
  getStudentFeeAccount,
  reactivateStudentAfterFees,
  type SolvencyStatus,
  type StudentFeeAccountResponse,
} from "@/lib/api/fees";
import { userHasRole } from "@/types/auth";
import {
  downloadReportCardPdf,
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

/** Date + heure de paiement (fuseau Africa/Douala). */
function formatPaymentAt(iso: string | null | undefined, locale: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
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
  kind: "ENROLLMENT" | "INSTALLMENT" | "EXTRA" | "PENALTY",
  installmentIndex: number | null,
): string | null {
  const matches = account.payments
    .filter(
      (p) =>
        p.status === "RECORDED" &&
        p.kind === kind &&
        (kind === "INSTALLMENT" || kind === "EXTRA"
          ? p.installmentIndex === installmentIndex
          : p.installmentIndex == null),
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
  const photoSectionRef = useRef<StudentSchoolPhotoHandle>(null);

  const listHref = studentListPath(workspaceHome);

  const [student, setStudent] = useState<StudentResponse | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [years, setYears] = useState<StudentYearRecordResponse[]>([]);
  const [reportCards, setReportCards] = useState<ReportCardSummaryResponse[]>([]);
  const [feeAccounts, setFeeAccounts] = useState<StudentFeeAccountResponse[]>([]);
  const [guardians, setGuardians] = useState<
    Array<{ link: StudentResponse["guardians"][number]; profile: GuardianResponse | null }>
  >([]);
  const [selectedYearId, setSelectedYearId] = useState<string>("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [cardBusy, setCardBusy] = useState(false);
  const [bulletinBusyId, setBulletinBusyId] = useState<string | null>(null);
  const [pendingKind, setPendingKind] = useState<
    "deactivate" | "reactivate" | "reactivateFees" | null
  >(null);
  const [actionBusy, setActionBusy] = useState(false);
  const canFeesReactivate =
    userHasRole(user, "DIRECTOR") || userHasRole(user, "SUPER_ADMIN");
  /** Source de vérité serveur : GET /fees/access (Direction / Super-admin / Admin+ACCOUNTANT). */
  const [canRecordPayments, setCanRecordPayments] = useState(false);
  const [feesAccessReady, setFeesAccessReady] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<
    "ENROLLMENT" | "PENALTY" | `INSTALLMENT:${number}` | `EXTRA:${number}` | null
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
        getFeesAccess(schoolId)
          .then((access) => ({ ...access, _ok: true as const }))
          .catch(() => ({
            canRead: false,
            canManageSchedules: false,
            canRecordPayments: false,
            canManagePolicy: false,
            _ok: false as const,
          })),
      ]);
      setCanRecordPayments(feesAccess.canRecordPayments === true);
      setFeesAccessReady(feesAccess._ok);

      const sortedYears = [...record.years].sort((a, b) =>
        (a.enrolledOn || a.academicYearLabel || "").localeCompare(
          b.enrolledOn || b.academicYearLabel || "",
        ),
      );
      setYears(sortedYears);
      setReportCards(cards);
      setSelectedYearId((prev) => {
        if (prev === "__all__") return prev;
        if (prev && sortedYears.some((y) => y.academicYearId === prev)) return prev;
        return sortedYears[sortedYears.length - 1]?.academicYearId ?? "__all__";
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
      setFeesAccessReady(false);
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

  const currentYear = years[years.length - 1] ?? null;
  const currentFee = useMemo(
    () =>
      feeAccounts.find((a) => a.academicYearId === (currentYear?.academicYearId ?? "")) ??
      null,
    [currentYear?.academicYearId, feeAccounts],
  );
  const feesExcludedAccount = useMemo(
    () => feeAccounts.find((a) => a.feesExcluded) ?? null,
    [feeAccounts],
  );
  const isFeesExcluded =
    Boolean(feesExcludedAccount) ||
    student?.inactiveReasonCode === "FEES_INSOLVENCY_EXCLUSION";

  /** Boutons paiement : droit serveur confirmé + année + barème applicable. */
  const showPaymentActions =
    feesAccessReady &&
    canRecordPayments &&
    Boolean(currentYear) &&
    currentFee != null &&
    currentFee.solvency !== "NOT_APPLICABLE";

  async function confirmAction() {
    if (!student || !pendingKind) return;
    setActionBusy(true);
    try {
      if (pendingKind === "reactivateFees") {
        const yearId =
          feesExcludedAccount?.academicYearId ??
          currentYear?.academicYearId ??
          years[years.length - 1]?.academicYearId;
        if (!yearId) {
          notify.error(t("detail.feesReactivateNoYear"));
          return;
        }
        await reactivateStudentAfterFees(student.id, {
          academicYearId: yearId,
          schoolId,
        });
        const next = await getStudent(student.id, schoolId);
        setStudent(next);
        applyCrumbs(next.fullName);
        await reloadFees();
        setPendingKind(null);
        notify.success(t("detail.feesReactivated"));
      } else {
        const next =
          pendingKind === "deactivate"
            ? await deactivateStudent(student.id, schoolId)
            : await reactivateStudent(student.id, schoolId);
        setStudent(next);
        applyCrumbs(next.fullName);
        setPendingKind(null);
        notify.success(
          pendingKind === "deactivate" ? t("deactivated") : t("reactivated"),
        );
      }
    } catch (error) {
      if (isAuthFailure(error)) return;
      if (error instanceof ApiError) notify.error(error.message);
      else notify.error(t("actionError"));
    } finally {
      setActionBusy(false);
    }
  }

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
      for (const extra of account.extraFees ?? []) {
        const paidAt = earliestPaymentAt(account, "EXTRA", extra.index);
        items.push({
          key: `e-${extra.index}`,
          label:
            extra.labelFr?.trim() ||
            extra.code ||
            t("detail.feeExtra", { index: extra.index }),
          dueDate: extra.dueDate,
          paidAt,
          punctuality: analyzePunctuality(extra.dueDate, extra.settled, paidAt),
        });
      }
      const penaltyAccrued = toNumber(account.penaltyTotalAccrued) ?? 0;
      if (penaltyAccrued > 0 || account.feesExcluded) {
        const penaltyPaid = toNumber(account.penaltyPaid) ?? 0;
        const settled = account.penaltySettled ?? penaltyPaid >= penaltyAccrued;
        const paidAt = earliestPaymentAt(account, "PENALTY", null);
        items.push({
          key: "penalty",
          label: t("detail.feePenalty"),
          dueDate: null,
          paidAt,
          punctuality: analyzePunctuality(null, settled, paidAt),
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

  const yearCards = useMemo(() => {
    const filtered =
      selectedYearId === "__all__"
        ? reportCards
        : reportCards.filter((c) => c.academicYearId === selectedYearId);
    return [...filtered].sort((a, b) => {
      const yearCmp = a.academicYearId.localeCompare(b.academicYearId);
      if (yearCmp !== 0) return yearCmp;
      const order = (type: string) => {
        const u = (type || "").toUpperCase();
        if (u === "SEQUENCE") return 0;
        if (u === "TERM") return 1;
        if (u === "ANNUAL") return 2;
        return 3;
      };
      const typeCmp = order(a.periodType) - order(b.periodType);
      if (typeCmp !== 0) return typeCmp;
      return (a.periodNumber ?? 0) - (b.periodNumber ?? 0);
    });
  }, [reportCards, selectedYearId]);

  async function openBulletinPdf(card: ReportCardSummaryResponse) {
    setBulletinBusyId(card.id);
    try {
      const blob = await downloadReportCardPdf(card.id, schoolId);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      if (isAuthFailure(error)) return;
      notify.error(t("detail.bulletinPdfError"));
    } finally {
      setBulletinBusyId(null);
    }
  }

  function bulletinLabel(card: ReportCardSummaryResponse): string {
    const type = (card.periodType || "").toUpperCase();
    if (type === "ANNUAL") return t("detail.bulletinAnnual");
    return t("detail.bulletinPeriod", {
      type: card.periodType,
      n: card.periodNumber ?? "—",
    });
  }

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
        <Skeleton className="h-44 w-full rounded-[var(--radius-lg)]" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Skeleton className="h-52 w-full rounded-[var(--radius-lg)]" />
          <Skeleton className="h-52 w-full rounded-[var(--radius-lg)]" />
        </div>
        <Skeleton className="h-40 w-full rounded-[var(--radius-lg)]" />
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
  const addressLine =
    [student.contact.address, student.contact.city].filter(Boolean).join(", ") || "—";

  return (
    <div className="space-y-5 slide-up md:space-y-6">
      <section
        className={cn(
          "rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] shadow-[var(--ios-shadow)]",
          !student.active && "opacity-[0.92]",
        )}
      >
        <div className="flex flex-col gap-5 p-4 sm:p-5 md:flex-row md:items-stretch md:gap-6 md:p-6">
          <div className="flex shrink-0 flex-col items-start gap-3">
            <StudentSchoolPhoto
              ref={photoSectionRef}
              studentId={student.id}
              name={student.fullName}
              hasPhoto={student.hasSchoolPhoto}
              active={student.active}
              schoolId={student.schoolId}
              size="card"
              editable={canManage}
              onUrlChange={setPhotoUrl}
              onUploaded={setStudent}
              onBusyChange={setPhotoBusy}
            />
            {canManage ? (
              <button
                type="button"
                disabled={photoBusy}
                onClick={() => photoSectionRef.current?.openPicker()}
                className="pressable inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ios-blue)] disabled:opacity-50"
              >
                <Camera className="size-3.5 stroke-[1.75]" aria-hidden />
                {photoBusy
                  ? tCommon("loading")
                  : student.hasSchoolPhoto
                    ? t("detail.photoActionChange")
                    : t("detail.photoActionAdd")}
              </button>
            ) : (
              <p className="max-w-[104px] text-[10px] leading-snug text-[var(--ios-tertiary-label)]">
                {t("detail.photoHint")}
              </p>
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--ios-tertiary-label)]">
                    {currentYear?.className
                      ? `${currentYear.className}${
                          currentYear.academicYearLabel
                            ? ` · ${currentYear.academicYearLabel}`
                            : ""
                        }`
                      : t("noClass")}
                  </p>
                  <h2 className="mt-1 text-[26px] font-semibold leading-tight tracking-[-0.03em] text-[var(--ios-label)] sm:text-[30px]">
                    {student.fullName}
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-[var(--ios-secondary-label)]">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[12px]">
                      <Hash className="size-3.5 shrink-0 stroke-[1.75]" aria-hidden />
                      {student.matricule || t("noMatricule")}
                    </span>
                    <span className="text-[var(--ios-separator)]" aria-hidden>
                      ·
                    </span>
                    <StaffSexMark
                      sex={student.sex}
                      label={student.sex ? t(`sexShort.${student.sex}`) : undefined}
                      undefinedLabel={t("sexUndefined")}
                    />
                    <span className="text-[var(--ios-separator)]" aria-hidden>
                      ·
                    </span>
                    <span>
                      {age != null ? t("ageYears", { age }) : t("ageUnknown")}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge tone={student.active ? "success" : "neutral"} className="gap-1.5 pl-1.5">
                    <span
                      className="size-1.5 shrink-0 rounded-full bg-current opacity-90"
                      aria-hidden
                    />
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
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--ios-separator)]/60 pt-4">
              <Button
                type="button"
                size="sm"
                leadingIcon={<IdCard className="size-3.5 stroke-[1.75]" aria-hidden />}
                loading={cardBusy}
                onClick={() => void downloadSchoolCard()}
              >
                {t("detail.downloadSchoolCard")}
              </Button>
              {showPaymentActions ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  leadingIcon={<Banknote className="size-3.5 stroke-[1.75]" aria-hidden />}
                  onClick={() => {
                    setPaymentTarget(null);
                    setPaymentOpen(true);
                  }}
                >
                  {t("detail.recordPayment")}
                </Button>
              ) : null}
              {canManage && student.active ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  leadingIcon={<PowerOff className="size-3.5 stroke-[1.75]" aria-hidden />}
                  onClick={() => setPendingKind("deactivate")}
                >
                  {t("actionDeactivate")}
                </Button>
              ) : null}
              {canManage &&
              !student.active &&
              student.inactiveReasonCode !== "FEES_INSOLVENCY_EXCLUSION" ? (
                <Button
                  type="button"
                  size="sm"
                  leadingIcon={<Power className="size-3.5 stroke-[1.75]" aria-hidden />}
                  onClick={() => setPendingKind("reactivate")}
                >
                  {t("actionReactivate")}
                </Button>
              ) : null}
              {canFeesReactivate && !student.active && isFeesExcluded ? (
                <Button
                  type="button"
                  size="sm"
                  leadingIcon={<Power className="size-3.5 stroke-[1.75]" aria-hidden />}
                  disabled={!(feesExcludedAccount ?? currentFee)?.canReactivateAfterFees}
                  onClick={() => setPendingKind("reactivateFees")}
                >
                  {t("detail.feesReactivateAction")}
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2 lg:gap-6">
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
              value={addressLine}
              icon={<MapPin className="size-4 stroke-[1.75]" />}
              stacked
            />
          </GroupedListItem>
        </GroupedList>
      </div>

      <section className="flex w-full flex-col">
        <h2 className="mb-2 px-4 text-[var(--text-footnote)] font-normal uppercase tracking-[0.02em] text-[var(--ios-secondary-label)]">
          {t("detail.guardiansSection")}
        </h2>
        {guardians.length === 0 ? (
          <div className="rounded-[var(--radius-md)] bg-[var(--ios-card)] px-4 py-4 shadow-[var(--ios-shadow)]">
            <p className="text-[var(--text-subhead)] text-[var(--ios-secondary-label)]">
              {t("detail.guardiansEmpty")}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {guardians.map(({ link, profile }) => {
              const gPhone = profile?.contact?.phones?.[0]?.trim() || null;
              const gEmail = profile?.contact?.email?.trim() || null;
              const login = profile?.loginUsername?.trim() || null;
              const hasLogin = Boolean(profile?.hasLoginAccount && login);
              const relationLabel = t(`detail.relationship.${link.relationship}`);
              const displayName = profile?.fullName?.trim() || relationLabel;
              const initials = displayName
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase() ?? "")
                .join("");
              return (
                <div
                  key={link.guardianId}
                  className="rounded-[var(--radius-md)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] px-4 py-4 shadow-[var(--ios-shadow)] sm:px-5"
                >
                  <div className="flex gap-3.5">
                    <span
                      className={cn(
                        "flex size-11 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold tracking-wide",
                        link.primary
                          ? "bg-[color-mix(in_srgb,var(--ios-blue)_14%,transparent)] text-[var(--ios-blue)]"
                          : "bg-[var(--ios-fill)] text-[var(--ios-secondary-label)]",
                      )}
                      aria-hidden
                    >
                      {initials || <Users className="size-4 stroke-[1.75]" />}
                    </span>
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="space-y-1.5">
                        <p className="truncate text-[14px] font-semibold leading-tight text-[var(--ios-label)]">
                          {displayName}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StaffSexMark
                            sex={profile?.sex ?? null}
                            label={
                              profile?.sex
                                ? t(`sexShort.${profile.sex}`)
                                : undefined
                            }
                            undefinedLabel={t("sexUndefined")}
                          />
                          <Badge tone={link.primary ? "blue" : "neutral"}>
                            {relationLabel}
                          </Badge>
                          {link.primary ? (
                            <Badge tone="success">{t("detail.primaryGuardian")}</Badge>
                          ) : null}
                        </div>
                      </div>

                      {(gEmail || gPhone) ? (
                        <ul className="space-y-1">
                          {gEmail ? (
                            <li className="flex min-w-0 items-center gap-2 text-[12px] text-[var(--ios-secondary-label)]">
                              <Mail
                                className="size-3.5 shrink-0 stroke-[1.75] text-[var(--ios-tertiary-label)]"
                                aria-hidden
                              />
                              <span className="truncate">{gEmail}</span>
                            </li>
                          ) : null}
                          {gPhone ? (
                            <li className="flex min-w-0 items-center gap-2 text-[12px] text-[var(--ios-secondary-label)]">
                              <Phone
                                className="size-3.5 shrink-0 stroke-[1.75] text-[var(--ios-tertiary-label)]"
                                aria-hidden
                              />
                              <span className="truncate">{gPhone}</span>
                            </li>
                          ) : null}
                        </ul>
                      ) : null}

                      {canManage || hasLogin ? (
                        <div
                          className={cn(
                            "inline-flex max-w-full items-center gap-1.5 rounded-[var(--radius-sm)] px-2 py-1 text-[11px] font-medium",
                            hasLogin
                              ? "bg-[var(--ios-success-soft)] text-[var(--ios-success)]"
                              : "bg-[var(--ios-fill)] text-[var(--ios-secondary-label)]",
                          )}
                        >
                          <KeyRound className="size-3 shrink-0 stroke-[1.75]" aria-hidden />
                          <span className="truncate">
                            {hasLogin && login
                              ? t("detail.guardianLogin", { username: login })
                              : t("detail.guardianNoLogin")}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <GroupedList header={t("detail.feesSection")} footer={t("detail.feesHint")}>
        <GroupedListItem className="block space-y-4 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex size-8 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--ios-blue)_12%,transparent)] text-[var(--ios-blue)]">
              <GraduationCap className="size-4 stroke-[1.75]" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[var(--ios-label)]">
                {t("detail.feesCurrent")}
              </p>
              {currentFee?.classLabel ? (
                <p className="text-[11px] text-[var(--ios-secondary-label)]">
                  {currentFee.classLabel}
                  {currentFee.currency ? ` · ${currentFee.currency}` : ""}
                </p>
              ) : null}
            </div>
            <Badge tone={solvencyTone(currentSolvency)} className="ml-1">
              {t(`solvency.${currentSolvency}`)}
            </Badge>
            {isFeesExcluded ? (
              <Badge tone="danger">{t("detail.feesExcludedBadge")}</Badge>
            ) : null}
            {showPaymentActions ? (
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

          {isFeesExcluded ? (
            <Alert
              tone="danger"
              title={t("detail.feesExcludedTitle")}
              description={
                canFeesReactivate
                  ? (feesExcludedAccount ?? currentFee)?.canReactivateAfterFees
                    ? t("detail.feesExcludedReadyHint")
                    : t("detail.feesExcludedSettleHint")
                  : t("detail.feesExcludedDirectorOnly")
              }
            />
          ) : null}

          {feeHistory.length === 0 ? (
            <p className="text-[var(--text-subhead)] text-[var(--ios-secondary-label)]">
              {t("detail.feesEmpty")}
            </p>
          ) : (
            <div className="space-y-3">
              {feeHistory.map((row, rowIndex) => (
                <div
                  key={row.academicYearId}
                  className={cn(
                    "overflow-hidden rounded-[var(--radius-md)] border border-[var(--ios-separator)]/55",
                    rowIndex === feeHistory.length - 1
                      ? "bg-[color-mix(in_srgb,var(--ios-fill)_28%,var(--ios-card))]"
                      : "bg-[var(--ios-card)]",
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2 border-b border-[var(--ios-separator)]/45 px-3.5 py-2.5">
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
                    {rowIndex === feeHistory.length - 1 ? (
                      <Badge tone="blue">{t("detail.currentYear")}</Badge>
                    ) : null}
                  </div>
                  {row.items.length === 0 ? (
                    <p className="px-3.5 py-3 text-[12px] text-[var(--ios-secondary-label)]">
                      {t("detail.feesNoSchedule")}
                    </p>
                  ) : (
                    <ul className="divide-y divide-[var(--ios-separator)]/45">
                      {row.items.map((item) => {
                        const toneBar =
                          item.punctuality === "ON_TIME"
                            ? "bg-[var(--ios-success)]"
                            : item.punctuality === "LATE"
                              ? "bg-[var(--ios-warning)]"
                              : item.punctuality === "UNPAID"
                                ? "bg-[var(--ios-danger)]"
                                : "bg-[var(--ios-fill-tertiary)]";
                        return (
                          <li
                            key={item.key}
                            className="flex flex-wrap items-center gap-3 px-3.5 py-2.5 text-[12px]"
                          >
                            <span
                              className={cn("h-8 w-1 shrink-0 rounded-full", toneBar)}
                              aria-hidden
                            />
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-[var(--ios-label)]">{item.label}</p>
                              {item.dueDate ? (
                                <p className="text-[11px] text-[var(--ios-secondary-label)]">
                                  {t("detail.dueOn", {
                                    date: formatDate(item.dueDate, locale),
                                  })}
                                  {item.paidAt
                                    ? ` · ${formatPaymentAt(item.paidAt, locale)}`
                                    : ""}
                                </p>
                              ) : item.paidAt ? (
                                <p className="text-[11px] text-[var(--ios-secondary-label)]">
                                  {formatPaymentAt(item.paidAt, locale)}
                                </p>
                              ) : null}
                            </div>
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
                            {showPaymentActions &&
                            row.academicYearId === currentYear?.academicYearId &&
                            item.punctuality === "UNPAID" ? (
                              <Button
                                type="button"
                                size="sm"
                                className="bg-[#F5C518] text-[#0A1E44] hover:brightness-[1.03] active:brightness-95"
                                onClick={() => {
                                  setPaymentTarget(
                                    item.key === "enrollment"
                                      ? "ENROLLMENT"
                                      : item.key === "penalty"
                                        ? "PENALTY"
                                        : item.key.startsWith("e-")
                                          ? (`EXTRA:${item.key.replace("e-", "")}` as `EXTRA:${number}`)
                                          : (`INSTALLMENT:${item.key.replace("i-", "")}` as `INSTALLMENT:${number}`),
                                  );
                                  setPaymentOpen(true);
                                }}
                              >
                                {t("detail.markPaid")}
                              </Button>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </GroupedListItem>
      </GroupedList>

      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2 lg:gap-6">
      <GroupedList
        className="h-full min-h-0"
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
        className="h-full min-h-0"
        header={t("detail.averagesSection")}
        footer={t("detail.averagesHint")}
      >
        <GroupedListItem className="block py-3">
          <div className="mb-2 flex items-center gap-2 px-1 text-[var(--ios-secondary-label)]">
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
      </div>

      <GroupedList
        header={t("detail.bulletinsSection")}
        footer={t("detail.bulletinsHint")}
      >
        <GroupedListItem className="block space-y-3 py-4">
          {years.length > 0 ? (
            <SegmentedControl
              value={selectedYearId}
              onChange={setSelectedYearId}
              ariaLabel={t("detail.bulletinsYearPicker")}
              className="w-full overflow-x-auto"
              options={[
                { value: "__all__", label: t("detail.bulletinsAllYears") },
                ...years.map((y) => ({
                  value: y.academicYearId,
                  label: y.academicYearLabel || y.academicYearId.slice(-7),
                })),
              ]}
            />
          ) : null}

          {yearCards.length === 0 ? (
            <p className="text-[var(--text-subhead)] text-[var(--ios-secondary-label)]">
              {t("detail.bulletinsEmpty")}
            </p>
          ) : (
            <ul className="space-y-2">
              {yearCards.map((card) => {
                const yearLabel =
                  years.find((y) => y.academicYearId === card.academicYearId)
                    ?.academicYearLabel || card.academicYearId;
                const avg = toNumber(card.average);
                const canOpen = ["PUBLISHED", "VALIDATED", "GENERATED", "DRAFT"].includes(
                  (card.status || "").toUpperCase(),
                );
                return (
                  <li
                    key={card.id}
                    className="flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border border-[var(--ios-separator)]/55 bg-[color-mix(in_srgb,var(--ios-fill)_22%,transparent)] px-3.5 py-3"
                  >
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--ios-card)] text-[var(--ios-secondary-label)] shadow-[var(--ios-shadow)]">
                      <FileText className="size-4 stroke-[1.75]" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-[var(--ios-label)]">
                        {bulletinLabel(card)}
                        {selectedYearId === "__all__" ? ` · ${yearLabel}` : ""}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--ios-secondary-label)]">
                        {[
                          avg != null ? avg.toFixed(2) : null,
                          card.rank != null ? `#${card.rank}` : null,
                          card.status,
                          formatInstantDate(card.generatedAt, locale),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <Badge
                      tone={
                        (card.status || "").toUpperCase() === "PUBLISHED"
                          ? "success"
                          : "neutral"
                      }
                    >
                      {card.status}
                    </Badge>
                    {canOpen ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={bulletinBusyId === card.id}
                        onClick={() => void openBulletinPdf(card)}
                      >
                        {bulletinBusyId === card.id
                          ? t("detail.bulletinOpening")
                          : t("detail.bulletinOpen")}
                      </Button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </GroupedListItem>
      </GroupedList>

      {showPaymentActions && currentYear ? (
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
            : pendingKind === "reactivateFees"
              ? t("detail.feesReactivateConfirmTitle")
              : t("reactivateConfirmTitle")
        }
        description={
          pendingKind === "deactivate"
            ? t("deactivateConfirmDescription", { name: student.fullName })
            : pendingKind === "reactivateFees"
              ? t("detail.feesReactivateConfirmDescription", {
                  name: student.fullName,
                })
              : t("reactivateConfirmDescription", { name: student.fullName })
        }
        confirmLabel={
          pendingKind === "deactivate"
            ? t("actionDeactivate")
            : pendingKind === "reactivateFees"
              ? t("detail.feesReactivateAction")
              : t("actionReactivate")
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
