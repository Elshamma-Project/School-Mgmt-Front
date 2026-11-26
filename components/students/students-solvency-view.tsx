"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  Search,
  Wallet,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { StudentFeePaymentDialog } from "@/components/students/student-fee-payment-dialog";
import { StudentInitialsAvatar } from "@/components/students/student-initials-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { HubYearBanner } from "@/components/workspace/hub-chrome";
import { listAcademicYears } from "@/lib/api/academic";
import {
  getFeesAccess,
  getFeesUnpaidSummary,
  getStudentFeeAccount,
  listSolvencySnapshots,
  type FeesUnpaidSummary,
  type SolvencyStatus,
  type StudentFeeAccountResponse,
} from "@/lib/api/fees";
import { listStudents, type StudentResponse } from "@/lib/api/student";
import { getRoleHomePath } from "@/lib/auth/workspaces";
import { useRouter } from "@/i18n/navigation";
import { notify } from "@/lib/ui/notify";
import { cn } from "@/lib/utils/cn";
import { useAuthStore } from "@/stores/auth-store";
import { ApiError, isAuthFailure } from "@/types/api";
import { primaryRole } from "@/types/auth";

type TargetKey = "ENROLLMENT" | `INSTALLMENT:${number}`;

function toNumber(value: string | number | null | undefined): number {
  if (value == null || value === "") return 0;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function formatAmount(
  value: string | number | null | undefined,
  currency: string | null | undefined,
  locale: string,
): string {
  const n = toNumber(value);
  const code = (currency || "XAF").toUpperCase();
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: code,
      maximumFractionDigits: 0,
    }).format(n);
  } catch {
    return `${n.toLocaleString(locale)} ${code}`;
  }
}

function solvencyTone(
  status: SolvencyStatus,
): "success" | "warning" | "danger" | "neutral" {
  if (status === "SOLVENT") return "success";
  if (status === "PENDING") return "warning";
  if (status === "INSOLVENT") return "danger";
  return "neutral";
}

const DONUT_COLORS: Record<SolvencyStatus, string> = {
  SOLVENT: "var(--ios-success)",
  PENDING: "#f59e0b",
  INSOLVENT: "var(--ios-danger)",
  NOT_APPLICABLE: "var(--ios-fill-tertiary)",
};

function DonutChart({
  segments,
  centerLabel,
  centerValue,
}: {
  segments: Array<{ key: string; value: number; color: string; label: string }>;
  centerLabel: string;
  centerValue: number;
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
  const r = 42;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="relative size-[148px] shrink-0">
        <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke="var(--ios-fill)"
            strokeWidth="14"
          />
          {segments.map((seg) => {
            const len = (seg.value / total) * c;
            const el = (
              <circle
                key={seg.key}
                cx="60"
                cy="60"
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth="14"
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <p className="text-[22px] font-semibold tabular-nums tracking-[-0.03em] text-[var(--ios-label)]">
            {centerValue}
          </p>
          <p className="text-[10px] font-medium uppercase tracking-[0.05em] text-[var(--ios-secondary-label)]">
            {centerLabel}
          </p>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-2">
        {segments.map((seg) => (
          <li key={seg.key} className="flex items-center justify-between gap-3 text-[12px]">
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ background: seg.color }}
                aria-hidden
              />
              <span className="truncate text-[var(--ios-secondary-label)]">{seg.label}</span>
            </span>
            <span className="tabular-nums font-semibold text-[var(--ios-label)]">{seg.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function UnpaidBars({
  rows,
  max,
}: {
  rows: Array<{ key: string; label: string; value: number; tone: "danger" | "amber" }>;
  max: number;
}) {
  const denom = Math.max(1, max);
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="mb-1 flex justify-between gap-2 text-[12px]">
            <span className="text-[var(--ios-secondary-label)]">{row.label}</span>
            <span className="tabular-nums font-semibold text-[var(--ios-label)]">{row.value}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[var(--ios-fill)]">
            <span
              className={cn(
                "block h-full rounded-full transition-[width] duration-[var(--duration-normal)]",
                row.tone === "danger" ? "bg-[var(--ios-danger)]" : "bg-[var(--ios-warning)]",
              )}
              style={{ width: `${(row.value / denom) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function StudentsSolvencyView() {
  const t = useTranslations("students");
  const tSolvency = useTranslations("students.solvencyWorkspace");
  const locale = useLocale();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const schoolId = useAuthStore((s) => s.user?.schoolId);
  const role = primaryRole(user);
  const workspaceHome = role ? getRoleHomePath(role) : "/administration";

  const [bootLoading, setBootLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [yearId, setYearId] = useState<string | null>(null);
  const [yearLabel, setYearLabel] = useState<string | null>(null);
  const [yearStatus, setYearStatus] = useState<string | null>(null);
  const [yearLocked, setYearLocked] = useState(false);
  const [students, setStudents] = useState<StudentResponse[]>([]);
  const [solvencyByStudentId, setSolvencyByStudentId] = useState<
    Record<string, SolvencyStatus>
  >({});
  const [unpaidSummary, setUnpaidSummary] = useState<FeesUnpaidSummary | null>(null);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [account, setAccount] = useState<StudentFeeAccountResponse | null>(null);
  const [accountLoading, setAccountLoading] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<TargetKey | null>(null);

  const loadOverview = useCallback(async () => {
    setBootLoading(true);
    try {
      const access = await getFeesAccess(schoolId);
      if (!access.canRecordPayments) {
        setAllowed(false);
        setBootLoading(false);
        return;
      }
      setAllowed(true);

      const [years, studentsPage] = await Promise.all([
        listAcademicYears({ page: 0, size: 20, schoolId }),
        listStudents({ page: 0, size: 500, schoolId }),
      ]);
      const year =
        years.content.find((y) => y.current) ??
        years.content.find((y) => y.status === "ACTIVE") ??
        years.content[0] ??
        null;
      setYearId(year?.id ?? null);
      setYearLabel(year?.label ?? null);
      setYearStatus(year?.status ?? null);
      setYearLocked(Boolean(year?.locked));
      setStudents(studentsPage.content.filter((s) => s.active));

      if (!year) {
        setSolvencyByStudentId({});
        setUnpaidSummary(null);
        return;
      }

      const ids = studentsPage.content.map((s) => s.id);
      const [snapshots, summary] = await Promise.all([
        ids.length
          ? listSolvencySnapshots({
              academicYearId: year.id,
              studentIds: ids,
              schoolId,
            }).catch(() => [])
          : Promise.resolve([]),
        getFeesUnpaidSummary({ academicYearId: year.id, schoolId }).catch(() => null),
      ]);
      setSolvencyByStudentId(
        Object.fromEntries(snapshots.map((s) => [s.studentId, s.status])),
      );
      setUnpaidSummary(summary);
    } catch (error) {
      if (isAuthFailure(error)) return;
      if (error instanceof ApiError) notify.error(error.message);
      else notify.error(tSolvency("loadError"));
      setAllowed(false);
    } finally {
      setBootLoading(false);
    }
  }, [schoolId, tSolvency]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const loadAccount = useCallback(
    async (studentId: string, academicYearId: string) => {
      setAccountLoading(true);
      try {
        const next = await getStudentFeeAccount({
          studentId,
          academicYearId,
          schoolId,
        });
        setAccount(next);
        setSolvencyByStudentId((prev) => ({ ...prev, [studentId]: next.solvency }));
      } catch (error) {
        if (isAuthFailure(error)) return;
        if (error instanceof ApiError) notify.error(error.message);
        else notify.error(tSolvency("accountError"));
        setAccount(null);
      } finally {
        setAccountLoading(false);
      }
    },
    [schoolId, tSolvency],
  );

  useEffect(() => {
    if (!selectedId || !yearId) {
      setAccount(null);
      return;
    }
    void loadAccount(selectedId, yearId);
  }, [loadAccount, selectedId, yearId]);

  const statusCounts = useMemo(() => {
    const counts: Record<SolvencyStatus, number> = {
      SOLVENT: 0,
      PENDING: 0,
      INSOLVENT: 0,
      NOT_APPLICABLE: 0,
    };
    for (const student of students) {
      const status = solvencyByStudentId[student.id] ?? "NOT_APPLICABLE";
      counts[status] += 1;
    }
    return counts;
  }, [solvencyByStudentId, students]);

  const searchHits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [] as StudentResponse[];
    return students
      .filter((s) => {
        return (
          s.fullName.toLowerCase().includes(q) ||
          s.matricule.toLowerCase().includes(q) ||
          (s.contact.email?.toLowerCase().includes(q) ?? false)
        );
      })
      .slice(0, 12);
  }, [query, students]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedId) ?? null,
    [selectedId, students],
  );

  const unpaidBars = useMemo(() => {
    const summary = unpaidSummary;
    return [
      {
        key: "enrollment",
        label: tSolvency("bars.enrollment"),
        value: summary?.enrollmentUnpaid ?? 0,
        tone: "danger" as const,
      },
      {
        key: "t1",
        label: tSolvency("bars.installment1"),
        value: summary?.installment1Unpaid ?? 0,
        tone: "amber" as const,
      },
      {
        key: "t2",
        label: tSolvency("bars.installment2"),
        value: summary?.installment2Unpaid ?? 0,
        tone: "amber" as const,
      },
      {
        key: "t3",
        label: tSolvency("bars.installment3"),
        value: summary?.installment3Unpaid ?? 0,
        tone: "amber" as const,
      },
    ];
  }, [tSolvency, unpaidSummary]);

  const unpaidMax = Math.max(1, ...unpaidBars.map((r) => r.value));

  function selectStudent(student: StudentResponse) {
    setSelectedId(student.id);
    setQuery(student.fullName);
  }

  function clearSelection() {
    setSelectedId(null);
    setQuery("");
    setAccount(null);
  }

  if (bootLoading) {
    return (
      <div className="px-1 py-2">
        <PageSkeleton variant="home" />
      </div>
    );
  }

  if (!allowed) {
    return (
      <EmptyState
        title={tSolvency("forbiddenTitle")}
        description={tSolvency("forbiddenDescription")}
        icon={<AlertTriangle className="size-9 stroke-[1.5]" aria-hidden />}
        action={
          <Button
            type="button"
            onClick={() => router.push(`${workspaceHome}/students` as `/${string}`)}
          >
            {tSolvency("backToStudents")}
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-5 slide-up">
      <HubYearBanner
        label={t("yearLabel")}
        yearLabel={yearLabel}
        yearStatus={yearStatus}
        yearStatusLabel={
          yearStatus && t.has(`yearStatus.${yearStatus}`)
            ? t(`yearStatus.${yearStatus}`)
            : yearStatus
        }
        yearLocked={yearLocked}
        lockedLabel={yearLocked ? t("yearLockedBadge") : null}
        hint={yearLocked ? tSolvency("yearLockedHint") : tSolvency("pageHint")}
        loading={false}
        emptyLabel={t("yearEmpty")}
      />

      <section className="rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] p-4 shadow-[var(--ios-shadow)] sm:p-5">
        <label className="block">
          <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
            {tSolvency("searchLabel")}
          </span>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-[var(--ios-tertiary-label)]"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (selectedId) setSelectedId(null);
              }}
              placeholder={tSolvency("searchPlaceholder")}
              className="h-14 w-full rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/70 bg-[var(--ios-bg)] pl-12 pr-12 text-[16px] text-[var(--ios-label)] outline-none transition-[border-color,box-shadow] placeholder:text-[var(--ios-tertiary-label)] focus:border-[var(--ios-blue)] focus:shadow-[var(--focus-ring)]"
              aria-label={tSolvency("searchLabel")}
              autoComplete="off"
            />
            {query ? (
              <button
                type="button"
                onClick={clearSelection}
                className="pressable absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-[var(--ios-secondary-label)] hover:bg-[var(--ios-fill)] hover:text-[var(--ios-label)]"
                aria-label={tSolvency("clearSearch")}
              >
                <X className="size-4" aria-hidden />
              </button>
            ) : null}
          </div>
        </label>

        {!selectedId && query.trim() ? (
          <ul className="mt-3 max-h-64 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--ios-separator)]/55">
            {searchHits.length === 0 ? (
              <li className="px-3.5 py-3 text-[13px] text-[var(--ios-secondary-label)]">
                {tSolvency("searchEmpty")}
              </li>
            ) : (
              searchHits.map((student) => {
                const status = solvencyByStudentId[student.id] ?? "NOT_APPLICABLE";
                return (
                  <li key={student.id} className="border-b border-[var(--ios-separator)]/45 last:border-b-0">
                    <button
                      type="button"
                      onClick={() => selectStudent(student)}
                      className="pressable flex w-full items-center gap-3 px-3.5 py-3 text-left hover:bg-[var(--ios-fill)]/70 focus-visible:shadow-[var(--focus-ring)]"
                    >
                      <StudentInitialsAvatar name={student.fullName} active={student.active} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold text-[var(--ios-label)]">
                          {student.fullName}
                        </p>
                        <p className="font-mono text-[11px] text-[var(--ios-secondary-label)]">
                          {student.matricule || "—"}
                        </p>
                      </div>
                      <Badge tone={solvencyTone(status)}>{t(`solvency.${status}`)}</Badge>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        ) : null}
      </section>

      {selectedStudent && yearId ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] p-4 shadow-[var(--ios-shadow)]">
            <div className="flex min-w-0 items-start gap-3">
              <StudentInitialsAvatar
                name={selectedStudent.fullName}
                active={selectedStudent.active}
              />
              <div className="min-w-0">
                <p className="truncate text-[18px] font-semibold tracking-[-0.02em] text-[var(--ios-label)]">
                  {selectedStudent.fullName}
                </p>
                <p className="mt-0.5 font-mono text-[12px] text-[var(--ios-secondary-label)]">
                  {selectedStudent.matricule || "—"}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Badge tone={solvencyTone(account?.solvency ?? "NOT_APPLICABLE")}>
                    {t(`solvency.${account?.solvency ?? "NOT_APPLICABLE"}`)}
                  </Badge>
                  {account?.classLabel ? (
                    <span className="text-[12px] text-[var(--ios-secondary-label)]">
                      {account.classLabel}
                      {account.currency ? ` · ${account.currency}` : ""}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={clearSelection}>
                {tSolvency("backToOverview")}
              </Button>
              {account && account.solvency !== "NOT_APPLICABLE" ? (
                <Button
                  type="button"
                  size="sm"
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
          </div>

          {accountLoading ? (
            <PageSkeleton variant="home" />
          ) : !account || account.solvency === "NOT_APPLICABLE" ? (
            <EmptyState
              title={tSolvency("noScheduleTitle")}
              description={t("detail.feesNoSchedule")}
              icon={<Wallet className="size-9 stroke-[1.5]" aria-hidden />}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] p-4 shadow-[var(--ios-shadow)]">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
                  {tSolvency("detailDue")}
                </h2>
                <ul className="mt-3 space-y-2.5">
                  {account.enrollmentFeeDue != null ? (
                    <li className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--ios-fill)]/50 px-3 py-2.5">
                      <div>
                        <p className="text-[13px] font-medium text-[var(--ios-label)]">
                          {t("detail.feeEnrollment")}
                        </p>
                        <p className="text-[11px] text-[var(--ios-secondary-label)]">
                          {tSolvency("paidOfDue", {
                            paid: formatAmount(
                              account.enrollmentFeePaid,
                              account.currency,
                              locale,
                            ),
                            due: formatAmount(
                              account.enrollmentFeeDue,
                              account.currency,
                              locale,
                            ),
                          })}
                        </p>
                      </div>
                      {toNumber(account.enrollmentFeePaid) <
                      toNumber(account.enrollmentFeeDue) ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setPaymentTarget("ENROLLMENT");
                            setPaymentOpen(true);
                          }}
                        >
                          {t("detail.markPaid")}
                        </Button>
                      ) : (
                        <Badge tone="success">{t("solvency.SOLVENT")}</Badge>
                      )}
                    </li>
                  ) : null}
                  {account.installments.map((inst) => {
                    const remaining = Math.max(
                      0,
                      toNumber(inst.amount) - toNumber(inst.paidAmount),
                    );
                    return (
                      <li
                        key={inst.index}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--ios-fill)]/50 px-3 py-2.5"
                      >
                        <div>
                          <p className="text-[13px] font-medium text-[var(--ios-label)]">
                            {t("detail.feeInstallment", { index: inst.index })}
                          </p>
                          <p className="text-[11px] text-[var(--ios-secondary-label)]">
                            {tSolvency("dueOnPaid", {
                              date: inst.dueDate,
                              paid: formatAmount(inst.paidAmount, account.currency, locale),
                              due: formatAmount(inst.amount, account.currency, locale),
                            })}
                          </p>
                        </div>
                        {remaining > 0 ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setPaymentTarget(`INSTALLMENT:${inst.index}`);
                              setPaymentOpen(true);
                            }}
                          >
                            {t("detail.markPaid")}
                          </Button>
                        ) : (
                          <Badge tone="success">{t("solvency.SOLVENT")}</Badge>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] p-4 shadow-[var(--ios-shadow)]">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
                  {tSolvency("detailPayments")}
                </h2>
                {account.payments.filter((p) => p.status === "RECORDED").length === 0 ? (
                  <p className="mt-3 text-[13px] text-[var(--ios-secondary-label)]">
                    {tSolvency("noPayments")}
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {account.payments
                      .filter((p) => p.status === "RECORDED")
                      .map((payment) => (
                        <li
                          key={payment.id}
                          className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ios-separator)]/40 py-2 last:border-b-0"
                        >
                          <div className="min-w-0">
                            <p className="text-[13px] font-medium text-[var(--ios-label)]">
                              {payment.kind === "ENROLLMENT"
                                ? t("detail.feeEnrollment")
                                : t("detail.feeInstallment", {
                                    index: payment.installmentIndex ?? 0,
                                  })}
                            </p>
                            <p className="truncate text-[11px] text-[var(--ios-secondary-label)]">
                              {payment.reference || "—"} · {payment.method}
                            </p>
                          </div>
                          <p className="tabular-nums text-[13px] font-semibold text-[var(--ios-label)]">
                            {formatAmount(payment.amount, account.currency, locale)}
                          </p>
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] p-4 shadow-[var(--ios-shadow)] sm:p-5">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
              {tSolvency("chartStatusTitle")}
            </h2>
            <p className="mt-1 text-[12px] text-[var(--ios-tertiary-label)]">
              {tSolvency("chartStatusHint")}
            </p>
            <div className="mt-4">
              <DonutChart
                centerLabel={tSolvency("chartTotal")}
                centerValue={students.length}
                segments={(
                  ["INSOLVENT", "PENDING", "SOLVENT", "NOT_APPLICABLE"] as SolvencyStatus[]
                ).map((key) => ({
                  key,
                  value: statusCounts[key],
                  color: DONUT_COLORS[key],
                  label: t(`solvency.${key}`),
                }))}
              />
            </div>
          </div>

          <div className="rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] p-4 shadow-[var(--ios-shadow)] sm:p-5">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
              {tSolvency("chartUnpaidTitle")}
            </h2>
            <p className="mt-1 text-[12px] text-[var(--ios-tertiary-label)]">
              {tSolvency("chartUnpaidHint")}
            </p>
            <div className="mt-4">
              <UnpaidBars rows={unpaidBars} max={unpaidMax} />
            </div>
            <p className="mt-4 text-[12px] text-[var(--ios-secondary-label)]">
              {tSolvency("insolventCount", {
                count: unpaidSummary?.insolventStudents ?? statusCounts.INSOLVENT,
              })}
            </p>
          </div>
        </section>
      )}

      {selectedStudent && yearId && account ? (
        <StudentFeePaymentDialog
          open={paymentOpen}
          onOpenChange={setPaymentOpen}
          studentId={selectedStudent.id}
          academicYearId={yearId}
          schoolId={schoolId}
          account={account}
          initialTarget={paymentTarget}
          onRecorded={() => {
            void loadAccount(selectedStudent.id, yearId);
            void loadOverview();
          }}
        />
      ) : null}
    </div>
  );
}
