"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type MouseEvent,
} from "react";
import {
  Cake,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Languages,
  MoreHorizontal,
  Pencil,
  Power,
  PowerOff,
  School,
  UserRound,
  Users,
  VenusAndMars,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { StaffSexMark } from "@/components/staff/staff-sex-mark";
import { StudentInitialsAvatar } from "@/components/students/student-initials-avatar";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import {
  HubLoadingRows,
  HubTableShell,
  HubToolbar,
  HubYearBanner,
} from "@/components/workspace/hub-chrome";
import { useRouter } from "@/i18n/navigation";
import {
  listAcademicYears,
  listClasses,
  type SchoolClassResponse,
  type SectionCode,
} from "@/lib/api/academic";
import {
  listSolvencySnapshots,
  type SolvencyStatus,
} from "@/lib/api/fees";
import {
  deactivateStudent,
  listEnrollments,
  listStudents,
  reactivateStudent,
  type EnrollmentResponse,
  type StudentResponse,
} from "@/lib/api/student";
import { userHasCapability } from "@/lib/auth/permissions";
import { getRoleHomePath } from "@/lib/auth/workspaces";
import {
  moduleListPath,
  parseStudentTab,
  STUDENT_TABS,
  type StudentTab,
} from "@/lib/modules/tabs";
import {
  ageFromDateOfBirth,
  matchesAgeBand,
  type AgeBand,
} from "@/lib/students/age";
import { studentDetailPath } from "@/lib/students/routes";
import { notify } from "@/lib/ui/notify";
import { cn } from "@/lib/utils/cn";
import { useAuthStore } from "@/stores/auth-store";
import { ApiError, isAuthFailure } from "@/types/api";
import { primaryRole } from "@/types/auth";

type PendingAction = {
  student: StudentResponse;
  kind: "deactivate" | "reactivate";
};

type StudentPlacement = {
  classId: string;
  className: string;
  section: string;
};

type SexFilter = "all" | "MALE" | "FEMALE" | "unknown";
type SectionFilter = "all" | SectionCode;

const AGE_BANDS: AgeBand[] = ["all", "lt10", "10-12", "13-15", "16plus", "unknown"];
const SECTION_CODES: SectionCode[] = ["FRANCOPHONE", "ANGLOPHONE", "BILINGUAL"];
const PAGE_SIZE_OPTIONS = [20, 50, 100, 200] as const;
type PageSize = (typeof PAGE_SIZE_OPTIONS)[number];

function resolveStudentAge(student: StudentResponse): number | null {
  if (typeof student.age === "number" && Number.isFinite(student.age)) {
    return student.age;
  }
  return ageFromDateOfBirth(student.dateOfBirth);
}

function SolvencyPill({
  status,
  labels,
}: {
  status: SolvencyStatus | undefined;
  labels: Record<SolvencyStatus, string>;
}) {
  const resolved: SolvencyStatus = status ?? "NOT_APPLICABLE";
  const tone =
    resolved === "SOLVENT"
      ? "bg-[var(--ios-success-soft)] text-[var(--ios-success)]"
      : resolved === "PENDING"
        ? "bg-[color-mix(in_srgb,#f59e0b_18%,var(--ios-card))] text-[#b45309]"
        : resolved === "INSOLVENT"
          ? "bg-[var(--ios-danger-soft)] text-[var(--ios-danger)]"
          : "bg-[var(--ios-fill)] text-[var(--ios-secondary-label)]";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
        tone,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {labels[resolved]}
    </span>
  );
}

export function StudentsHubView() {
  const t = useTranslations("students");
  const tAcademic = useTranslations("academic");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const searchParams = useSearchParams();
  const schoolId = useAuthStore((s) => s.user?.schoolId);
  const user = useAuthStore((s) => s.user);
  const role = primaryRole(user);
  const workspaceHome = role ? getRoleHomePath(role) : "/administration";
  const canManage = userHasCapability(user?.roles, "manageStudents");

  const tab = parseStudentTab(searchParams.get("tab"));
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [yearLabel, setYearLabel] = useState<string | null>(null);
  const [yearStatus, setYearStatus] = useState<string | null>(null);
  const [yearLocked, setYearLocked] = useState(false);
  const [yearId, setYearId] = useState<string | null>(null);
  const [students, setStudents] = useState<StudentResponse[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentResponse[]>([]);
  const [classes, setClasses] = useState<SchoolClassResponse[]>([]);
  /** studentId → classe / section (année courante). */
  const [placementByStudentId, setPlacementByStudentId] = useState<
    Record<string, StudentPlacement>
  >({});
  const [solvencyByStudentId, setSolvencyByStudentId] = useState<
    Record<string, SolvencyStatus>
  >({});
  const [filterSection, setFilterSection] = useState<SectionFilter>("all");
  const [filterClassId, setFilterClassId] = useState<string>("all");
  const [filterSex, setFilterSex] = useState<SexFilter>("all");
  const [filterAgeBand, setFilterAgeBand] = useState<AgeBand>("all");
  const [pageSize, setPageSize] = useState<PageSize>(20);
  const [page, setPage] = useState(0);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const selectTab = (next: StudentTab) => {
    router.replace(moduleListPath(workspaceHome, "students", next, "all"));
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [years, studentsPage] = await Promise.all([
        listAcademicYears({ page: 0, size: 20, schoolId }),
        listStudents({ page: 0, size: 500, schoolId }),
      ]);
      const year =
        years.content.find((y) => y.current) ??
        years.content.find((y) => y.status === "ACTIVE") ??
        years.content[0] ??
        null;
      setYearLabel(year?.label ?? null);
      setYearStatus(year?.status ?? null);
      setYearLocked(Boolean(year?.locked));
      setYearId(year?.id ?? null);
      setStudents(studentsPage.content);

      if (year) {
        const [enrollmentsPage, classesPage] = await Promise.all([
          listEnrollments({
            page: 0,
            size: 200,
            academicYearId: year.id,
            schoolId,
          }),
          listClasses({
            academicYearId: year.id,
            page: 0,
            size: 100,
            schoolId,
          }),
        ]);
        setEnrollments(enrollmentsPage.content);
        setClasses(classesPage.content);
        const classById = Object.fromEntries(
          classesPage.content.map((c) => [c.id, c]),
        );
        const nextPlacement: Record<string, StudentPlacement> = {};
        for (const enrollment of enrollmentsPage.content) {
          const status = (enrollment.status ?? "").toUpperCase();
          const existing = nextPlacement[enrollment.studentId];
          if (existing && status !== "ENROLLED") continue;
          const schoolClass = classById[enrollment.classId];
          nextPlacement[enrollment.studentId] = {
            classId: enrollment.classId,
            className: schoolClass?.name?.trim() || enrollment.classId,
            section: String(schoolClass?.section ?? ""),
          };
        }
        setPlacementByStudentId(nextPlacement);

        const studentIds = studentsPage.content.map((s) => s.id);
        if (studentIds.length > 0) {
          try {
            const snapshots = await listSolvencySnapshots({
              academicYearId: year.id,
              studentIds,
              schoolId,
            });
            setSolvencyByStudentId(
              Object.fromEntries(snapshots.map((s) => [s.studentId, s.status])),
            );
          } catch {
            setSolvencyByStudentId({});
          }
        } else {
          setSolvencyByStudentId({});
        }
      } else {
        setEnrollments([]);
        setClasses([]);
        setPlacementByStudentId({});
        setSolvencyByStudentId({});
      }
    } catch (error) {
      if (isAuthFailure(error)) return;
      if (error instanceof ApiError) notify.error(error.message);
      else notify.error(t("loadError"));
      setStudents([]);
      setEnrollments([]);
      setClasses([]);
      setPlacementByStudentId({});
      setSolvencyByStudentId({});
    } finally {
      setLoading(false);
    }
  }, [schoolId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!menuId) return;
    function onDocClick() {
      setMenuId(null);
    }
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, [menuId]);

  const classOptions = useMemo(() => {
    const list =
      filterSection === "all"
        ? classes
        : classes.filter((c) => String(c.section) === filterSection);
    return [...list].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  }, [classes, filterSection]);

  useEffect(() => {
    if (filterClassId === "all") return;
    if (!classOptions.some((c) => c.id === filterClassId)) {
      setFilterClassId("all");
    }
  }, [classOptions, filterClassId]);

  useEffect(() => {
    setPage(0);
  }, [
    filterAgeBand,
    filterClassId,
    filterSection,
    filterSex,
    pageSize,
    query,
    tab,
  ]);

  const filtersActive =
    filterSection !== "all" ||
    filterClassId !== "all" ||
    filterSex !== "all" ||
    filterAgeBand !== "all";

  const q = query.trim().toLowerCase();
  const filteredStudents = useMemo(() => {
    let rows = students;
    if (tab === "active") rows = rows.filter((s) => s.active);
    if (tab === "inactive") rows = rows.filter((s) => !s.active);

    rows = rows.filter((s) => {
      const placement = placementByStudentId[s.id];
      if (filterSection !== "all" && placement?.section !== filterSection) return false;
      if (filterClassId !== "all" && placement?.classId !== filterClassId) return false;
      if (filterSex === "unknown" && s.sex) return false;
      if (filterSex === "MALE" || filterSex === "FEMALE") {
        if (s.sex !== filterSex) return false;
      }
      const age = resolveStudentAge(s);
      if (!matchesAgeBand(age, filterAgeBand)) return false;
      return true;
    });

    if (!q) return rows;
    return rows.filter((s) => {
      const placement = placementByStudentId[s.id];
      const classLabel = placement?.className?.toLowerCase() ?? "";
      const age = resolveStudentAge(s);
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.matricule.toLowerCase().includes(q) ||
        (s.contact.email?.toLowerCase().includes(q) ?? false) ||
        classLabel.includes(q) ||
        (age != null && String(age).includes(q))
      );
    });
  }, [
    filterAgeBand,
    filterClassId,
    filterSection,
    filterSex,
    placementByStudentId,
    q,
    students,
    tab,
  ]);

  const studentTotal = filteredStudents.length;
  const studentTotalPages = studentTotal === 0 ? 0 : Math.ceil(studentTotal / pageSize);
  const safeStudentPage =
    studentTotalPages === 0 ? 0 : Math.min(page, studentTotalPages - 1);
  const pagedStudents = useMemo(
    () =>
      filteredStudents.slice(
        safeStudentPage * pageSize,
        safeStudentPage * pageSize + pageSize,
      ),
    [filteredStudents, pageSize, safeStudentPage],
  );
  const studentFrom = studentTotal === 0 ? 0 : safeStudentPage * pageSize + 1;
  const studentTo = Math.min(studentTotal, (safeStudentPage + 1) * pageSize);
  const showStudentPager = studentTotalPages > 1;

  const filteredEnrollments = useMemo(() => {
    if (!q) return enrollments;
    return enrollments.filter((e) =>
      [e.studentId, e.classId, e.status, e.studentFullName, e.studentMatricule]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [enrollments, q]);

  const stats = useMemo(
    () => ({
      total: students.length,
      active: students.filter((s) => s.active).length,
      inactive: students.filter((s) => !s.active).length,
      enrollments: enrollments.length,
    }),
    [enrollments.length, students],
  );

  const showing =
    tab === "enrollments" ? filteredEnrollments : pagedStudents;

  function openDetail(student: StudentResponse) {
    router.push(studentDetailPath(workspaceHome, student.id));
  }

  function stopRowNav(e: MouseEvent) {
    e.stopPropagation();
  }

  async function confirmPendingAction() {
    if (!pending) return;
    setActionBusy(true);
    try {
      if (pending.kind === "deactivate") {
        await deactivateStudent(pending.student.id, schoolId);
        notify.success(t("deactivated"));
      } else {
        await reactivateStudent(pending.student.id, schoolId);
        notify.success(t("reactivated"));
      }
      setPending(null);
      await load();
    } catch (error) {
      if (isAuthFailure(error)) return;
      if (error instanceof ApiError) notify.error(error.message);
      else notify.error(t("actionError"));
    } finally {
      setActionBusy(false);
    }
  }

  function ActionMenu({ student }: { student: StudentResponse }) {
    const open = menuId === student.id;
    if (!canManage) return null;
    return (
      <div className="relative" onClick={stopRowNav}>
        <button
          type="button"
          aria-label={t("actions")}
          aria-expanded={open}
          className="pressable inline-flex size-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--ios-secondary-label)] hover:bg-[var(--ios-fill)] hover:text-[var(--ios-label)] focus-visible:shadow-[var(--focus-ring)]"
          onClick={(e) => {
            e.stopPropagation();
            setMenuId(open ? null : student.id);
          }}
        >
          <MoreHorizontal className="size-4 stroke-[1.75]" aria-hidden />
        </button>
        {open ? (
          <div
            role="menu"
            className="absolute right-0 z-20 mt-1 w-[200px] overflow-hidden rounded-[var(--radius-md)] border border-[var(--ios-separator)] bg-[var(--ios-card)] py-1 shadow-[var(--ios-shadow-lg)]"
          >
            <button
              type="button"
              role="menuitem"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] font-medium text-[var(--ios-label)] hover:bg-[var(--ios-fill)]"
              onClick={() => {
                setMenuId(null);
                openDetail(student);
              }}
            >
              <Pencil className="size-3.5 stroke-[1.75]" aria-hidden />
              {t("actionEdit")}
            </button>
            {student.active ? (
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] font-medium text-[var(--ios-danger)] hover:bg-[var(--ios-danger-soft)]"
                onClick={() => {
                  setMenuId(null);
                  setPending({ student, kind: "deactivate" });
                }}
              >
                <PowerOff className="size-3.5 stroke-[1.75]" aria-hidden />
                {t("actionDeactivate")}
              </button>
            ) : (
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] font-medium text-[var(--ios-success)] hover:bg-[var(--ios-success-soft)]"
                onClick={() => {
                  setMenuId(null);
                  setPending({ student, kind: "reactivate" });
                }}
              >
                <Power className="size-3.5 stroke-[1.75]" aria-hidden />
                {t("actionReactivate")}
              </button>
            )}
          </div>
        ) : null}
      </div>
    );
  }

  function RowActions({ student }: { student: StudentResponse }) {
    return (
      <div
        className="inline-flex items-center justify-end gap-0.5 rounded-[var(--radius-md)] bg-[var(--ios-fill)]/0 p-0.5 transition-colors group-hover:bg-[var(--ios-fill)]/55"
        onClick={stopRowNav}
      >
        {canManage ? (
          student.active ? (
            <button
              type="button"
              title={t("actionDeactivate")}
              aria-label={t("actionDeactivate")}
              className="pressable inline-flex size-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--ios-secondary-label)] hover:bg-[var(--ios-danger-soft)] hover:text-[var(--ios-danger)] focus-visible:shadow-[var(--focus-ring)]"
              onClick={() => setPending({ student, kind: "deactivate" })}
            >
              <PowerOff className="size-3.5 stroke-[1.75]" aria-hidden />
            </button>
          ) : (
            <button
              type="button"
              title={t("actionReactivate")}
              aria-label={t("actionReactivate")}
              className="pressable inline-flex size-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--ios-secondary-label)] hover:bg-[var(--ios-success-soft)] hover:text-[var(--ios-success)] focus-visible:shadow-[var(--focus-ring)]"
              onClick={() => setPending({ student, kind: "reactivate" })}
            >
              <Power className="size-3.5 stroke-[1.75]" aria-hidden />
            </button>
          )
        ) : null}
        <button
          type="button"
          title={t("actionEdit")}
          aria-label={t("actionEdit")}
          className="pressable inline-flex size-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--ios-secondary-label)] hover:bg-[var(--ios-card)] hover:text-[var(--ios-label)] focus-visible:shadow-[var(--focus-ring)]"
          onClick={() => openDetail(student)}
        >
          <Pencil className="size-3.5 stroke-[1.75]" aria-hidden />
        </button>
        <ActionMenu student={student} />
      </div>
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
        hint={yearLocked ? t("yearLockedHint") : undefined}
        loading={loading}
        emptyLabel={t("yearEmpty")}
      />

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <StatCard
          label={t("stats.total")}
          value={stats.total}
          loading={loading}
          tone="blue"
          active={tab === "all"}
          onSelect={() => selectTab("all")}
          icon={<Users className="size-[18px] stroke-[1.75]" aria-hidden />}
        />
        <StatCard
          label={t("stats.active")}
          value={stats.active}
          loading={loading}
          tone="green"
          active={tab === "active"}
          onSelect={() => selectTab("active")}
          icon={<UserRound className="size-[18px] stroke-[1.75]" aria-hidden />}
        />
        <StatCard
          label={t("stats.inactive")}
          value={stats.inactive}
          loading={loading}
          tone="slate"
          active={tab === "inactive"}
          onSelect={() => selectTab("inactive")}
          icon={<UserRound className="size-[18px] stroke-[1.75]" aria-hidden />}
        />
        <StatCard
          label={t("stats.enrollments")}
          value={stats.enrollments}
          loading={loading}
          tone="amber"
          active={tab === "enrollments"}
          onSelect={() => selectTab("enrollments")}
          icon={<GraduationCap className="size-[18px] stroke-[1.75]" aria-hidden />}
        />
      </div>

      <HubToolbar
        tabs={STUDENT_TABS.map((key) => ({ key, label: t(`tabs.${key}`) }))}
        activeTab={tab}
        onTabChange={(key) => selectTab(key as StudentTab)}
        tabsAriaLabel={t("tabsNav")}
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder={t(`search.${tab}`)}
      />

      {tab !== "enrollments" ? (
        <div className="flex flex-col gap-2.5 rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] p-3.5 shadow-[var(--ios-shadow)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
              {t("filters.title")}
            </p>
            {filtersActive ? (
              <button
                type="button"
                className="pressable text-[12px] font-semibold text-[var(--ios-blue)] focus-visible:shadow-[var(--focus-ring)]"
                onClick={() => {
                  setFilterSection("all");
                  setFilterClassId("all");
                  setFilterSex("all");
                  setFilterAgeBand("all");
                }}
              >
                {t("filters.reset")}
              </button>
            ) : null}
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <label className="flex min-w-0 flex-col gap-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ios-secondary-label)]">
                <Languages className="size-3.5 shrink-0 stroke-[1.75]" aria-hidden />
                {t("filters.section")}
              </span>
              <Select
                value={filterSection}
                onChange={(e) => setFilterSection(e.target.value as SectionFilter)}
                aria-label={t("filters.section")}
              >
                <option value="all">{t("filters.all")}</option>
                {SECTION_CODES.map((code) => (
                  <option key={code} value={code}>
                    {tAcademic.has(`sections.${code}`)
                      ? tAcademic(`sections.${code}`)
                      : code}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex min-w-0 flex-col gap-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ios-secondary-label)]">
                <School className="size-3.5 shrink-0 stroke-[1.75]" aria-hidden />
                {t("filters.class")}
              </span>
              <Select
                value={filterClassId}
                onChange={(e) => setFilterClassId(e.target.value)}
                aria-label={t("filters.class")}
              >
                <option value="all">{t("filters.all")}</option>
                {classOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex min-w-0 flex-col gap-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ios-secondary-label)]">
                <VenusAndMars className="size-3.5 shrink-0 stroke-[1.75]" aria-hidden />
                {t("filters.sex")}
              </span>
              <Select
                value={filterSex}
                onChange={(e) => setFilterSex(e.target.value as SexFilter)}
                aria-label={t("filters.sex")}
              >
                <option value="all">{t("filters.all")}</option>
                <option value="MALE">{t("sexShort.MALE")} — {t("filters.sexMale")}</option>
                <option value="FEMALE">{t("sexShort.FEMALE")} — {t("filters.sexFemale")}</option>
                <option value="unknown">{t("filters.sexUnknown")}</option>
              </Select>
            </label>
            <label className="flex min-w-0 flex-col gap-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ios-secondary-label)]">
                <Cake className="size-3.5 shrink-0 stroke-[1.75]" aria-hidden />
                {t("filters.age")}
              </span>
              <Select
                value={filterAgeBand}
                onChange={(e) => setFilterAgeBand(e.target.value as AgeBand)}
                aria-label={t("filters.age")}
              >
                {AGE_BANDS.map((band) => (
                  <option key={band} value={band}>
                    {t(`filters.ageBands.${band}`)}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex min-w-0 flex-col gap-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ios-secondary-label)]">
                <Users className="size-3.5 shrink-0 stroke-[1.75]" aria-hidden />
                {t("filters.pageSize")}
              </span>
              <Select
                value={String(pageSize)}
                onChange={(e) => {
                  const next = Number(e.target.value) as PageSize;
                  setPageSize(PAGE_SIZE_OPTIONS.includes(next) ? next : 20);
                }}
                aria-label={t("filters.pageSize")}
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {t("filters.pageSizeOption", { size })}
                  </option>
                ))}
              </Select>
            </label>
          </div>
        </div>
      ) : null}

      {loading ? (
        <HubLoadingRows />
      ) : showing.length === 0 ? (
        <EmptyState
          title={t(`empty.${tab}.title`)}
          description={t(`empty.${tab}.description`)}
          icon={<GraduationCap className="size-9 stroke-[1.5]" aria-hidden />}
        />
      ) : tab === "enrollments" ? (
        <>
          <ul className="space-y-2.5 md:hidden">
            {filteredEnrollments.map((item) => (
              <li
                key={item.id}
                className="rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] p-3.5 shadow-[var(--ios-shadow)]"
              >
                <p className="text-[13px] font-semibold text-[var(--ios-label)]">{item.status}</p>
                <p className="mt-1 font-mono text-[11px] text-[var(--ios-secondary-label)]">
                  {item.studentFullName || item.studentId}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--ios-secondary-label)]">
                  {item.classId}
                </p>
              </li>
            ))}
          </ul>
          <HubTableShell countLabel={t("tableCount", { count: filteredEnrollments.length })}>
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--ios-separator)] bg-[color-mix(in_srgb,var(--ios-fill)_42%,var(--ios-card))]">
                  <th className="px-5 py-3.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
                    {t("columns.studentId")}
                  </th>
                  <th className="px-3 py-3.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
                    {t("columns.classId")}
                  </th>
                  <th className="px-3 py-3.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
                    {t("columns.status")}
                  </th>
                  <th className="px-5 py-3.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
                    {t("columns.year")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredEnrollments.map((item, index) => (
                  <tr
                    key={item.id}
                    className={cn(
                      "border-b border-[var(--ios-separator)]/55 last:border-b-0",
                      index % 2 === 1 &&
                        "bg-[color-mix(in_srgb,var(--ios-fill)_22%,transparent)]",
                    )}
                  >
                    <td className="px-5 py-3.5 font-mono text-[12px] text-[var(--ios-label)]">
                      {item.studentFullName || item.studentId}
                    </td>
                    <td className="px-3 py-3.5 font-mono text-[12px] text-[var(--ios-secondary-label)]">
                      {item.classId}
                    </td>
                    <td className="px-3 py-3.5 text-[12px] text-[var(--ios-label)]">{item.status}</td>
                    <td className="px-5 py-3.5 text-[12px] text-[var(--ios-secondary-label)]">
                      {yearId === item.academicYearId ? yearLabel : item.academicYearId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </HubTableShell>
        </>
      ) : (
        <>
          {showStudentPager ? (
            <div className="flex flex-wrap items-center justify-between gap-2 md:hidden">
              <p className="text-[11px] text-[var(--ios-secondary-label)]">
                {t("pagination.range", {
                  from: studentFrom,
                  to: studentTo,
                  total: studentTotal,
                })}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeStudentPage <= 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="pressable inline-flex h-8 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--ios-separator)]/70 bg-[var(--ios-card)] px-2.5 text-[12px] font-medium text-[var(--ios-label)] disabled:opacity-40"
                  aria-label={t("pagination.previous")}
                >
                  <ChevronLeft className="size-3.5" aria-hidden />
                </button>
                <button
                  type="button"
                  disabled={safeStudentPage >= studentTotalPages - 1}
                  onClick={() => setPage((p) => p + 1)}
                  className="pressable inline-flex h-8 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--ios-separator)]/70 bg-[var(--ios-card)] px-2.5 text-[12px] font-medium text-[var(--ios-label)] disabled:opacity-40"
                  aria-label={t("pagination.next")}
                >
                  <ChevronRight className="size-3.5" aria-hidden />
                </button>
              </div>
            </div>
          ) : null}

          <ul className="space-y-2.5 md:hidden">
            {pagedStudents.map((item) => (
              <li
                key={item.id}
                className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] shadow-[var(--ios-shadow)]"
              >
                <div className="flex items-start gap-3 p-3.5">
                  <button
                    type="button"
                    onClick={() => openDetail(item)}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:shadow-[var(--focus-ring)]"
                  >
                    <StudentInitialsAvatar
                      name={item.fullName}
                      active={item.active}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-[13px] font-semibold tracking-[-0.01em] text-[var(--ios-label)]">
                          {item.fullName}
                        </p>
                        <SolvencyPill
                          status={solvencyByStudentId[item.id]}
                          labels={{
                            SOLVENT: t("solvency.SOLVENT"),
                            PENDING: t("solvency.PENDING"),
                            INSOLVENT: t("solvency.INSOLVENT"),
                            NOT_APPLICABLE: t("solvency.NOT_APPLICABLE"),
                          }}
                        />
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[var(--ios-secondary-label)]">
                        {item.contact.email || t("noContact")}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] text-[var(--ios-secondary-label)]">
                        <span className="truncate whitespace-nowrap">
                          {item.matricule || "—"}
                        </span>
                        <StaffSexMark
                          sex={item.sex}
                          label={item.sex ? t(`sexShort.${item.sex}`) : undefined}
                          undefinedLabel={t("sexUndefined")}
                        />
                      </p>
                      <p className="mt-1 truncate text-[11px] text-[var(--ios-secondary-label)]">
                        {placementByStudentId[item.id]?.className || t("noClass")}
                        {" · "}
                        {resolveStudentAge(item) != null
                          ? t("ageYears", { age: resolveStudentAge(item)! })
                          : t("ageUnknown")}
                      </p>
                    </div>
                  </button>
                  <ActionMenu student={item} />
                </div>
              </li>
            ))}
          </ul>

          <HubTableShell
            countLabel={
              showStudentPager
                ? t("pagination.range", {
                    from: studentFrom,
                    to: studentTo,
                    total: studentTotal,
                  })
                : t("tableCount", { count: studentTotal })
            }
            footer={
              showStudentPager ? (
                <>
                  <p className="text-[11px] text-[var(--ios-secondary-label)]">
                    {t("pagination.pageOf", {
                      page: safeStudentPage + 1,
                      total: studentTotalPages,
                    })}
                  </p>
                  <button
                    type="button"
                    disabled={safeStudentPage <= 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="pressable inline-flex h-8 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--ios-separator)]/70 bg-[var(--ios-card)] px-2.5 text-[12px] font-medium text-[var(--ios-label)] transition-colors hover:bg-[var(--ios-fill)]/45 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label={t("pagination.previous")}
                  >
                    <ChevronLeft className="size-3.5" aria-hidden />
                    <span className="hidden sm:inline">{t("pagination.previous")}</span>
                  </button>
                  <button
                    type="button"
                    disabled={safeStudentPage >= studentTotalPages - 1}
                    onClick={() => setPage((p) => p + 1)}
                    className="pressable inline-flex h-8 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--ios-separator)]/70 bg-[var(--ios-card)] px-2.5 text-[12px] font-medium text-[var(--ios-label)] transition-colors hover:bg-[var(--ios-fill)]/45 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label={t("pagination.next")}
                  >
                    <span className="hidden sm:inline">{t("pagination.next")}</span>
                    <ChevronRight className="size-3.5" aria-hidden />
                  </button>
                </>
              ) : undefined
            }
          >
            <table className="w-full min-w-[1040px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--ios-separator)] bg-[color-mix(in_srgb,var(--ios-fill)_42%,var(--ios-card))]">
                  <th className="px-5 py-3.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
                    {t("columns.name")}
                  </th>
                  <th className="px-3 py-3.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
                    {t("columns.matricule")}
                  </th>
                  <th className="px-3 py-3.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
                    {t("columns.sex")}
                  </th>
                  <th className="px-3 py-3.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
                    {t("columns.class")}
                  </th>
                  <th className="px-3 py-3.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
                    {t("columns.age")}
                  </th>
                  <th className="px-3 py-3.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
                    {t("columns.solvency")}
                  </th>
                  <th className="px-5 py-3.5 text-right text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
                    {t("columns.actions")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {pagedStudents.map((item, index) => {
                  const age = resolveStudentAge(item);
                  const placement = placementByStudentId[item.id];
                  return (
                  <tr
                    key={item.id}
                    tabIndex={0}
                    role="link"
                    onClick={() => openDetail(item)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openDetail(item);
                      }
                    }}
                    className={cn(
                      "group cursor-pointer border-b border-[var(--ios-separator)]/55 last:border-b-0 transition-colors duration-[var(--duration-fast)]",
                      index % 2 === 1 &&
                        "bg-[color-mix(in_srgb,var(--ios-fill)_22%,transparent)]",
                      "hover:bg-[color-mix(in_srgb,var(--ios-blue)_6%,var(--ios-card))]",
                      "focus-visible:bg-[color-mix(in_srgb,var(--ios-blue)_8%,var(--ios-card))] focus-visible:outline-none",
                      !item.active && "opacity-70",
                    )}
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex min-w-[220px] items-center gap-3">
                        <StudentInitialsAvatar
                          name={item.fullName}
                          active={item.active}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold tracking-[-0.015em] text-[var(--ios-label)] group-hover:text-[var(--ios-blue)]">
                            {item.fullName}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-[var(--ios-secondary-label)]">
                            {item.contact.email || t("noContact")}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3.5">
                      <span className="inline-flex whitespace-nowrap rounded-[var(--radius-sm)] border border-[var(--ios-separator)]/70 bg-[var(--ios-card)] px-2 py-1 font-mono text-[11px] text-[var(--ios-secondary-label)]">
                        {item.matricule || "—"}
                      </span>
                    </td>
                    <td className="px-3 py-3.5">
                      <StaffSexMark
                        sex={item.sex}
                        label={item.sex ? t(`sexShort.${item.sex}`) : undefined}
                        undefinedLabel={t("sexUndefined")}
                      />
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        className={cn(
                          "whitespace-nowrap text-[12px]",
                          placement
                            ? "text-[var(--ios-label)]"
                            : "text-[var(--ios-secondary-label)]",
                        )}
                      >
                        {placement?.className || t("noClass")}
                      </span>
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        className={cn(
                          "whitespace-nowrap text-[12px] tabular-nums",
                          age != null
                            ? "text-[var(--ios-label)]"
                            : "text-[var(--ios-secondary-label)]",
                        )}
                      >
                        {age != null ? t("ageYears", { age }) : t("ageUnknown")}
                      </span>
                    </td>
                    <td className="px-3 py-3.5">
                      <SolvencyPill
                        status={solvencyByStudentId[item.id]}
                        labels={{
                          SOLVENT: t("solvency.SOLVENT"),
                          PENDING: t("solvency.PENDING"),
                          INSOLVENT: t("solvency.INSOLVENT"),
                          NOT_APPLICABLE: t("solvency.NOT_APPLICABLE"),
                        }}
                      />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <RowActions student={item} />
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </HubTableShell>
        </>
      )}

      <ConfirmDialog
        open={Boolean(pending)}
        onOpenChange={(open) => {
          if (!open && !actionBusy) setPending(null);
        }}
        title={
          pending?.kind === "deactivate"
            ? t("deactivateConfirmTitle")
            : t("reactivateConfirmTitle")
        }
        description={
          pending
            ? pending.kind === "deactivate"
              ? t("deactivateConfirmDescription", { name: pending.student.fullName })
              : t("reactivateConfirmDescription", { name: pending.student.fullName })
            : undefined
        }
        confirmLabel={
          pending?.kind === "deactivate" ? t("actionDeactivate") : t("actionReactivate")
        }
        cancelLabel={tCommon("cancel")}
        tone={pending?.kind === "deactivate" ? "destructive" : "default"}
        onConfirm={() => {
          if (!actionBusy) void confirmPendingAction();
        }}
      />
    </div>
  );
}
