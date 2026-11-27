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
import { StudentFeeVoidPaymentDialog } from "@/components/students/student-fee-void-payment-dialog";
import { StudentInitialsAvatar } from "@/components/students/student-initials-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { listAcademicYears } from "@/lib/api/academic";
import {
  getFeesAccess,
  getFeesDashboardSummary,
  getStudentFeeAccount,
  listSolvencySnapshots,
  type FeePaymentResponse,
  type FeesDashboardSummary,
  type SolvencyStatus,
  type StudentFeeAccountResponse,
} from "@/lib/api/fees";
import { listStudents, type StudentResponse } from "@/lib/api/student";
import { getRoleHomePath } from "@/lib/auth/workspaces";
import { formatInstant } from "@/lib/datetime/format";
import { useRouter } from "@/i18n/navigation";
import { notify } from "@/lib/ui/notify";
import { cn } from "@/lib/utils/cn";
import { useAuthStore } from "@/stores/auth-store";
import { ApiError, isAuthFailure } from "@/types/api";
import { primaryRole } from "@/types/auth";

type TargetKey = "ENROLLMENT" | `INSTALLMENT:${number}` | `EXTRA:${number}`;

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
  centerValue: number | string;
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
  rows: Array<{ key: string; label: string; value: number; tone: "danger" | "amber" | "blue" }>;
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
                row.tone === "danger"
                  ? "bg-[var(--ios-danger)]"
                  : row.tone === "blue"
                    ? "bg-[var(--ios-blue)]"
                    : "bg-[var(--ios-warning)]",
              )}
              style={{ width: `${(row.value / denom) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function DualLineChart({
  points,
  ariaLabel,
  amountLabel,
  countLabel,
  emptyLabel,
}: {
  points: Array<{ label: string; amount: number; count: number; cumulative: number }>;
  ariaLabel: string;
  amountLabel: string;
  countLabel: string;
  emptyLabel: string;
}) {
  if (points.length === 0) {
    return (
      <p className="py-6 text-center text-[13px] text-[var(--ios-secondary-label)]">{emptyLabel}</p>
    );
  }

  const width = 640;
  const height = 180;
  const padX = 36;
  const padY = 22;
  const amounts = points.map((p) => p.amount);
  const cumulatives = points.map((p) => p.cumulative);
  const counts = points.map((p) => p.count);
  const maxAmount = Math.max(1, ...amounts, ...cumulatives);
  const maxCount = Math.max(1, ...counts);

  const xAt = (i: number) =>
    points.length === 1
      ? width / 2
      : padX + (i * (width - padX * 2)) / (points.length - 1);
  const yAmount = (v: number) =>
    height - padY - (v / maxAmount) * (height - padY * 2);
  const yCount = (v: number) =>
    height - padY - (v / maxCount) * (height - padY * 2);

  const amountPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAmount(p.amount).toFixed(1)}`)
    .join(" ");
  const cumulativePath = points
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAmount(p.cumulative).toFixed(1)}`,
    )
    .join(" ");
  const countPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yCount(p.count).toFixed(1)}`)
    .join(" ");
  const areaPath = [
    `M ${xAt(0).toFixed(1)} ${yAmount(0).toFixed(1)}`,
    ...points.map(
      (p, i) => `L ${xAt(i).toFixed(1)} ${yAmount(p.amount).toFixed(1)}`,
    ),
    `L ${xAt(points.length - 1).toFixed(1)} ${yAmount(0).toFixed(1)}`,
    "Z",
  ].join(" ");

  const tickIndexes =
    points.length <= 8
      ? points.map((_, i) => i)
      : [0, Math.floor(points.length / 3), Math.floor((2 * points.length) / 3), points.length - 1];

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[180px] w-full min-w-[300px]"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          <linearGradient id="solvencyCollectFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--ios-blue)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--ios-blue)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = height - padY - ratio * (height - padY * 2);
          return (
            <line
              key={ratio}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="var(--ios-separator)"
              strokeWidth="1"
            />
          );
        })}
        <path d={areaPath} fill="url(#solvencyCollectFill)" />
        <path
          d={cumulativePath}
          fill="none"
          stroke="#F5C518"
          strokeWidth="2"
          strokeDasharray="5 4"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <path
          d={amountPath}
          fill="none"
          stroke="var(--ios-blue)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <path
          d={countPath}
          fill="none"
          stroke="var(--ios-success)"
          strokeWidth="1.75"
          strokeLinejoin="round"
          strokeLinecap="round"
          opacity="0.85"
        />
        {tickIndexes.map((i) => (
          <text
            key={points[i]?.label ?? i}
            x={xAt(i)}
            y={height - 4}
            textAnchor="middle"
            fontSize="9"
            fill="var(--ios-secondary-label)"
          >
            {points[i]?.label}
          </text>
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-[var(--ios-secondary-label)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3 rounded bg-[var(--ios-blue)]" aria-hidden />
          {amountLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3 rounded bg-[#F5C518]" aria-hidden />
          Σ
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3 rounded bg-[var(--ios-success)]" aria-hidden />
          {countLabel}
        </span>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "neutral" | "danger" | "success" | "warning" | "gold";
}) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] p-3.5 shadow-[var(--ios-shadow)]",
        tone === "danger" && "border-[var(--ios-danger)]/35",
        tone === "success" && "border-[var(--ios-success)]/35",
        tone === "warning" && "border-[var(--ios-warning)]/40",
        tone === "gold" && "border-[#F5C518]/55",
      )}
    >
      <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
        {label}
      </p>
      <p
        className={cn(
          "mt-1.5 text-[18px] font-semibold tabular-nums tracking-[-0.02em] text-[var(--ios-label)]",
          tone === "danger" && "text-[var(--ios-danger)]",
          tone === "success" && "text-[var(--ios-success)]",
          tone === "gold" && "text-[#0A1E44]",
        )}
      >
        {value}
      </p>
      {hint ? (
        <p className="mt-1 text-[11px] text-[var(--ios-tertiary-label)]">{hint}</p>
      ) : null}
    </div>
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
  const [students, setStudents] = useState<StudentResponse[]>([]);
  const [solvencyByStudentId, setSolvencyByStudentId] = useState<
    Record<string, SolvencyStatus>
  >({});
  const [dashboard, setDashboard] = useState<FeesDashboardSummary | null>(null);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [account, setAccount] = useState<StudentFeeAccountResponse | null>(null);
  const [accountLoading, setAccountLoading] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<TargetKey | null>(null);
  const [voidPayment, setVoidPayment] = useState<FeePaymentResponse | null>(null);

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
      setStudents(studentsPage.content.filter((s) => s.active));

      if (!year) {
        setSolvencyByStudentId({});
        setDashboard(null);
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
        getFeesDashboardSummary({ academicYearId: year.id, schoolId }).catch(() => null),
      ]);
      setSolvencyByStudentId(
        Object.fromEntries(snapshots.map((s) => [s.studentId, s.status])),
      );
      setDashboard(summary);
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
    if (dashboard) {
      return {
        SOLVENT: dashboard.solventStudents,
        PENDING: dashboard.pendingStudents,
        INSOLVENT: dashboard.insolventStudents,
        NOT_APPLICABLE: dashboard.notApplicableStudents,
      } satisfies Record<SolvencyStatus, number>;
    }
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
  }, [dashboard, solvencyByStudentId, students]);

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

  const currency = dashboard?.currency ?? "XAF";

  const unpaidBars = useMemo(() => {
    const installmentBars = (dashboard?.installmentsUnpaid ?? []).map((row) => ({
      key: `t${row.index}`,
      label: tSolvency("bars.installment", { index: row.index }),
      value: row.unpaidCount,
      tone: "amber" as const,
    }));
    return [
      {
        key: "enrollment",
        label: tSolvency("bars.enrollment"),
        value: dashboard?.enrollmentUnpaid ?? 0,
        tone: "danger" as const,
      },
      ...installmentBars,
    ];
  }, [dashboard, tSolvency]);

  const unpaidMax = Math.max(1, ...unpaidBars.map((r) => r.value));

  const levelBars = useMemo(() => {
    return (dashboard?.insolventByLevel ?? []).map((row) => ({
      key: row.levelId,
      label: row.levelLabel,
      value: row.insolventCount,
      tone: "danger" as const,
    }));
  }, [dashboard]);

  const levelMax = Math.max(1, ...levelBars.map((r) => r.value), 1);

  const exclusionBars = useMemo(() => {
    const risk = dashboard?.exclusionRisk;
    if (!risk) return [];
    return [
      {
        key: "d14",
        label: tSolvency("risk.day14"),
        value: risk.day14,
        tone: "amber" as const,
      },
      {
        key: "d21",
        label: tSolvency("risk.day21"),
        value: risk.day21,
        tone: "amber" as const,
      },
      {
        key: "dmax",
        label: tSolvency("risk.dayMax", { days: risk.graceDays }),
        value: risk.day28OrMax,
        tone: "danger" as const,
      },
    ];
  }, [dashboard, tSolvency]);

  const exclusionMax = Math.max(1, ...exclusionBars.map((r) => r.value), 1);

  const collectionPoints = useMemo(() => {
    const rows = dashboard?.dailyCollections ?? [];
    let cumulative = 0;
    return rows.map((row) => {
      const amount = toNumber(row.amount);
      cumulative += amount;
      const day = row.date.slice(5);
      return {
        label: day,
        amount,
        count: row.count,
        cumulative,
      };
    });
  }, [dashboard]);

  const punctualitySegments = useMemo(() => {
    const p = dashboard?.punctuality;
    return [
      {
        key: "onTime",
        value: p?.onTimeCount ?? 0,
        color: "var(--ios-success)",
        label: tSolvency("punctuality.onTime"),
      },
      {
        key: "late",
        value: p?.lateCount ?? 0,
        color: "var(--ios-warning)",
        label: tSolvency("punctuality.late"),
      },
      {
        key: "unpaid",
        value: p?.unpaidDueCount ?? 0,
        color: "var(--ios-danger)",
        label: tSolvency("punctuality.unpaidDue"),
      },
    ];
  }, [dashboard, tSolvency]);

  const punctualityTotal =
    punctualitySegments.reduce((sum, s) => sum + s.value, 0) || 1;
  const onTimePct = Math.round(
    ((dashboard?.punctuality.onTimeCount ?? 0) / punctualityTotal) * 100,
  );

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
                          className="bg-[#F5C518] text-[#0A1E44] hover:brightness-[1.03] active:brightness-95"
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
                            className="bg-[#F5C518] text-[#0A1E44] hover:brightness-[1.03] active:brightness-95"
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
                  {(account.extraFees ?? []).map((extra) => {
                    const remaining = Math.max(
                      0,
                      toNumber(extra.amount) - toNumber(extra.paidAmount),
                    );
                    return (
                      <li
                        key={`extra-${extra.index}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--ios-fill)]/50 px-3 py-2.5"
                      >
                        <div>
                          <p className="text-[13px] font-medium text-[var(--ios-label)]">
                            {extra.labelFr?.trim() ||
                              extra.code ||
                              t("detail.feeExtra", { index: extra.index })}
                          </p>
                          <p className="text-[11px] text-[var(--ios-secondary-label)]">
                            {tSolvency("dueOnPaid", {
                              date: extra.dueDate,
                              paid: formatAmount(extra.paidAmount, account.currency, locale),
                              due: formatAmount(extra.amount, account.currency, locale),
                            })}
                          </p>
                        </div>
                        {remaining > 0 ? (
                          <Button
                            type="button"
                            size="sm"
                            className="bg-[#F5C518] text-[#0A1E44] hover:brightness-[1.03] active:brightness-95"
                            onClick={() => {
                              setPaymentTarget(`EXTRA:${extra.index}`);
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
                      .map((payment) => {
                        const label =
                          payment.kind === "ENROLLMENT"
                            ? t("detail.feeEnrollment")
                            : payment.kind === "PENALTY"
                              ? t("detail.feePenalty")
                              : payment.kind === "EXTRA"
                                ? t("detail.feeExtra", {
                                    index: payment.installmentIndex ?? 0,
                                  })
                                : t("detail.feeInstallment", {
                                    index: payment.installmentIndex ?? 0,
                                  });
                        return (
                        <li
                          key={payment.id}
                          className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ios-separator)]/40 py-2 last:border-b-0"
                        >
                          <div className="min-w-0">
                            <p className="text-[13px] font-medium text-[var(--ios-label)]">
                              {label}
                            </p>
                            <p className="truncate text-[11px] text-[var(--ios-secondary-label)]">
                              {payment.reference || "—"} · {payment.method}
                            </p>
                            {payment.paidAt ? (
                              <p className="mt-0.5 text-[11px] text-[var(--ios-secondary-label)]">
                                {formatInstant(payment.paidAt, locale) ?? payment.paidAt}
                              </p>
                            ) : null}
                          </div>
                          <div className="flex items-center gap-2">
                            <p className="tabular-nums text-[13px] font-semibold text-[var(--ios-label)]">
                              {formatAmount(payment.amount, account.currency, locale)}
                            </p>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => setVoidPayment(payment)}
                            >
                              {t("detail.voidAction")}
                            </Button>
                          </div>
                        </li>
                        );
                      })}
                  </ul>
                )}
                {(account.voidedPayments ?? []).length > 0 ? (
                  <div className="mt-4 border-t border-[var(--ios-separator)]/50 pt-3">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-tertiary-label)]">
                      {tSolvency("voidedPayments")}
                    </h3>
                    <ul className="mt-2 space-y-2">
                      {(account.voidedPayments ?? []).map((payment) => (
                        <li
                          key={payment.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-1.5"
                        >
                          <div className="min-w-0">
                            <p className="text-[12px] text-[var(--ios-secondary-label)]">
                              {payment.kind === "ENROLLMENT"
                                ? t("detail.feeEnrollment")
                                : payment.kind === "PENALTY"
                                  ? t("detail.feePenalty")
                                  : payment.kind === "EXTRA"
                                    ? t("detail.feeExtra", {
                                        index: payment.installmentIndex ?? 0,
                                      })
                                    : t("detail.feeInstallment", {
                                        index: payment.installmentIndex ?? 0,
                                      })}
                              <Badge tone="neutral" className="ml-2">
                                VOID
                              </Badge>
                            </p>
                            {payment.voidReason ? (
                              <p className="mt-0.5 text-[11px] text-[var(--ios-tertiary-label)]">
                                {payment.voidReason}
                              </p>
                            ) : null}
                          </div>
                          <p className="tabular-nums text-[12px] text-[var(--ios-secondary-label)] line-through">
                            {formatAmount(payment.amount, account.currency, locale)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard
              label={tSolvency("kpi.totalDue")}
              value={formatAmount(dashboard?.totalDue, currency, locale)}
            />
            <KpiCard
              label={tSolvency("kpi.totalCollected")}
              value={formatAmount(dashboard?.totalCollected, currency, locale)}
              tone="success"
            />
            <KpiCard
              label={tSolvency("kpi.totalOutstanding")}
              value={formatAmount(dashboard?.totalOutstanding, currency, locale)}
              tone="danger"
            />
            <KpiCard
              label={tSolvency("kpi.enrollmentUnpaid")}
              value={String(dashboard?.enrollmentFeeUnpaidStudents ?? 0)}
              hint={tSolvency("kpi.enrollmentUnpaidHint")}
              tone="warning"
            />
            <KpiCard
              label={tSolvency("kpi.penalties")}
              value={String(dashboard?.studentsWithPenalties ?? 0)}
              hint={formatAmount(dashboard?.penaltyTotalAmount, currency, locale)}
              tone="danger"
            />
            <KpiCard
              label={tSolvency("kpi.payments7d")}
              value={formatAmount(dashboard?.recentPayments.last7DaysAmount, currency, locale)}
              hint={tSolvency("kpi.paymentsCount", {
                count: dashboard?.recentPayments.last7DaysCount ?? 0,
              })}
              tone="gold"
            />
            <KpiCard
              label={tSolvency("kpi.payments30d")}
              value={formatAmount(dashboard?.recentPayments.last30DaysAmount, currency, locale)}
              hint={tSolvency("kpi.paymentsCount", {
                count: dashboard?.recentPayments.last30DaysCount ?? 0,
              })}
            />
            <KpiCard
              label={tSolvency("kpi.punctuality")}
              value={`${onTimePct} %`}
              hint={tSolvency("kpi.punctualityHint")}
              tone="success"
            />
          </div>

          <div className="rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] p-4 shadow-[var(--ios-shadow)] sm:p-5">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
              {tSolvency("chartCollectionsTitle")}
            </h2>
            <p className="mt-1 text-[12px] text-[var(--ios-tertiary-label)]">
              {tSolvency("chartCollectionsHint")}
            </p>
            <div className="mt-3">
              <DualLineChart
                points={collectionPoints}
                ariaLabel={tSolvency("chartCollectionsTitle")}
                amountLabel={tSolvency("chartLegendAmount")}
                countLabel={tSolvency("chartLegendCount")}
                emptyLabel={tSolvency("chartCollectionsEmpty")}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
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
                  centerValue={
                    statusCounts.SOLVENT +
                    statusCounts.PENDING +
                    statusCounts.INSOLVENT +
                    statusCounts.NOT_APPLICABLE
                  }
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
                {tSolvency("chartPunctualityTitle")}
              </h2>
              <p className="mt-1 text-[12px] text-[var(--ios-tertiary-label)]">
                {tSolvency("chartPunctualityHint")}
              </p>
              <div className="mt-4">
                <DonutChart
                  centerLabel="%"
                  centerValue={onTimePct}
                  segments={punctualitySegments}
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
                  count: dashboard?.insolventStudents ?? statusCounts.INSOLVENT,
                })}
              </p>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] p-4 shadow-[var(--ios-shadow)] sm:p-5">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
                {tSolvency("chartLevelsTitle")}
              </h2>
              <p className="mt-1 text-[12px] text-[var(--ios-tertiary-label)]">
                {tSolvency("chartLevelsHint")}
              </p>
              <div className="mt-4">
                {levelBars.length === 0 ? (
                  <p className="text-[13px] text-[var(--ios-secondary-label)]">
                    {tSolvency("chartLevelsEmpty")}
                  </p>
                ) : (
                  <UnpaidBars rows={levelBars} max={levelMax} />
                )}
              </div>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] p-4 shadow-[var(--ios-shadow)] sm:p-5 lg:col-span-2">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
                {tSolvency("chartRiskTitle")}
              </h2>
              <p className="mt-1 text-[12px] text-[var(--ios-tertiary-label)]">
                {tSolvency("chartRiskHint", {
                  days: dashboard?.exclusionRisk.graceDays ?? 28,
                })}
              </p>
              <div className="mt-4 max-w-xl">
                <UnpaidBars rows={exclusionBars} max={exclusionMax} />
              </div>
            </div>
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

      {selectedStudent && yearId && account ? (
        <StudentFeeVoidPaymentDialog
          open={Boolean(voidPayment)}
          onOpenChange={(open) => {
            if (!open) setVoidPayment(null);
          }}
          payment={voidPayment}
          schoolId={schoolId}
          currency={account.currency}
          paymentLabel={
            voidPayment?.kind === "ENROLLMENT"
              ? t("detail.feeEnrollment")
              : voidPayment?.kind === "PENALTY"
                ? t("detail.feePenalty")
                : t("detail.feeInstallment", {
                    index: voidPayment?.installmentIndex ?? 0,
                  })
          }
          onVoided={() => {
            void loadAccount(selectedStudent.id, yearId);
            void loadOverview();
          }}
        />
      ) : null}
    </div>
  );
}
