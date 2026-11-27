"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, Plus, Trash2, Wallet } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import {
  listAcademicYears,
  listLevels,
  localizedLabel,
  type AcademicYearResponse,
  type LevelResponse,
} from "@/lib/api/academic";
import {
  defaultInstallmentDueDate,
  getFeesAccess,
  listTuitionSchedules,
  upsertTuitionSchedule,
  type TuitionScheduleResponse,
} from "@/lib/api/fees";
import { notify } from "@/lib/ui/notify";
import { useAuthStore } from "@/stores/auth-store";
import { ApiError, isAuthFailure } from "@/types/api";
import { userHasRole } from "@/types/auth";

type DraftInstallment = {
  index: number;
  amount: string;
  dueDate: string;
};

type LevelDraft = {
  levelId: string;
  enrollmentFee: string;
  currency: string;
  installments: DraftInstallment[];
  dirty: boolean;
  saving: boolean;
};

function amountToInput(value: string | number | null | undefined): string {
  if (value == null) return "";
  return String(value);
}

function parseAmount(raw: string): number | null {
  const normalized = raw.trim().replace(",", ".");
  if (!normalized) return null;
  const n = Number(normalized);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function scheduleToDraft(schedule: TuitionScheduleResponse): Omit<LevelDraft, "dirty" | "saving"> {
  return {
    levelId: schedule.levelId,
    enrollmentFee: amountToInput(schedule.enrollmentFee),
    currency: schedule.currency || "XAF",
    installments: [...schedule.installments]
      .sort((a, b) => a.index - b.index)
      .map((inst) => ({
        index: inst.index,
        amount: amountToInput(inst.amount),
        dueDate: inst.dueDate,
      })),
  };
}

function emptyDraft(levelId: string, yearStart: string): Omit<LevelDraft, "dirty" | "saving"> {
  return {
    levelId,
    enrollmentFee: "25000",
    currency: "XAF",
    installments: [1, 2, 3].map((index) => ({
      index,
      amount: "50000",
      dueDate: defaultInstallmentDueDate(yearStart, index),
    })),
  };
}

type FeesSchedulesViewProps = {
  /** Masque le bandeau titre quand le hub Scolarité l’affiche déjà. */
  embedded?: boolean;
};

export function FeesSchedulesView({ embedded = false }: FeesSchedulesViewProps) {
  const t = useTranslations("fees");
  const locale = useLocale();
  const schoolId = useAuthStore((s) => s.user?.schoolId);
  const user = useAuthStore((s) => s.user);
  const canManageClient =
    userHasRole(user, "DIRECTOR") || userHasRole(user, "SUPER_ADMIN");

  const [bootLoading, setBootLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [year, setYear] = useState<AcademicYearResponse | null>(null);
  const [levels, setLevels] = useState<LevelResponse[]>([]);
  const [schedulesByLevel, setSchedulesByLevel] = useState<
    Record<string, TuitionScheduleResponse>
  >({});
  const [drafts, setDrafts] = useState<Record<string, LevelDraft>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (useAuthStore.persist.hasHydrated()) {
      setAuthReady(true);
      return;
    }
    return useAuthStore.persist.onFinishHydration(() => setAuthReady(true));
  }, []);

  const load = useCallback(async () => {
    if (!authReady) return;
    setBootLoading(true);
    try {
      let canManage = canManageClient;
      try {
        const access = await getFeesAccess(schoolId);
        canManage = access.canManageSchedules || canManageClient;
      } catch (accessError) {
        if (isAuthFailure(accessError)) return;
        // API indisponible : on s’appuie sur le rôle client (directeur / super-admin).
        if (!canManageClient) {
          setAllowed(false);
          return;
        }
      }

      if (!canManage) {
        setAllowed(false);
        return;
      }
      setAllowed(true);

      const [yearsPage, levelsPage] = await Promise.all([
        listAcademicYears({ page: 0, size: 20, schoolId }),
        listLevels({ page: 0, size: 200, schoolId }),
      ]);
      const currentYear =
        yearsPage.content.find((y) => y.current) ??
        yearsPage.content.find((y) => y.status === "ACTIVE") ??
        yearsPage.content[0] ??
        null;
      setYear(currentYear);

      const activeLevels = levelsPage.content
        .filter((l) => l.active)
        .sort((a, b) => a.order - b.order || a.code.localeCompare(b.code));
      setLevels(activeLevels);

      if (!currentYear) {
        setSchedulesByLevel({});
        setDrafts({});
        return;
      }

      const yearStartDate = currentYear.startDate;
      let byLevel: Record<string, TuitionScheduleResponse> = {};
      try {
        const schedules = await listTuitionSchedules({
          academicYearId: currentYear.id,
          schoolId,
        });
        byLevel = {};
        for (const s of schedules) byLevel[s.levelId] = s;
      } catch (schedulesError) {
        if (isAuthFailure(schedulesError)) return;
        notify.error(
          schedulesError instanceof ApiError
            ? schedulesError.message
            : t("loadError"),
        );
      }
      setSchedulesByLevel(byLevel);

      const nextDrafts: Record<string, LevelDraft> = {};
      for (const level of activeLevels) {
        const existing = byLevel[level.id];
        const base = existing
          ? scheduleToDraft(existing)
          : emptyDraft(level.id, yearStartDate);
        nextDrafts[level.id] = { ...base, dirty: false, saving: false };
      }
      setDrafts(nextDrafts);
    } catch (error) {
      if (isAuthFailure(error)) return;
      notify.error(error instanceof ApiError ? error.message : t("loadError"));
      // Ne pas retirer l’accès directeur si seul le chargement des données échoue.
      if (!canManageClient) setAllowed(false);
    } finally {
      setBootLoading(false);
    }
  }, [authReady, canManageClient, schoolId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const yearStart = year?.startDate ?? "";

  const { francophoneLevels, anglophoneLevels, bilingualLevels, showTwoColumns } =
    useMemo(() => {
      const fr = levels.filter((l) => l.section === "FRANCOPHONE");
      const en = levels.filter((l) => l.section === "ANGLOPHONE");
      const bi = levels.filter((l) => l.section === "BILINGUAL");
      // Tenant bilingue = au moins un niveau FR et un niveau EN actifs.
      return {
        francophoneLevels: fr,
        anglophoneLevels: en,
        bilingualLevels: bi,
        showTwoColumns: fr.length > 0 && en.length > 0,
      };
    }, [levels]);

  function updateDraft(levelId: string, patch: Partial<LevelDraft>) {
    setDrafts((prev) => {
      const current = prev[levelId];
      if (!current) return prev;
      return {
        ...prev,
        [levelId]: { ...current, ...patch, dirty: true },
      };
    });
  }

  function setInstallments(levelId: string, installments: DraftInstallment[]) {
    const reindexed = installments.map((inst, i) => ({
      ...inst,
      index: i + 1,
    }));
    updateDraft(levelId, { installments: reindexed });
  }

  function addInstallment(levelId: string) {
    const draft = drafts[levelId];
    if (!draft || draft.installments.length >= 12) return;
    const index = draft.installments.length + 1;
    setInstallments(levelId, [
      ...draft.installments,
      {
        index,
        amount: "0",
        dueDate: defaultInstallmentDueDate(yearStart, index),
      },
    ]);
  }

  function removeInstallment(levelId: string, index: number) {
    const draft = drafts[levelId];
    if (!draft || draft.installments.length <= 1) return;
    setInstallments(
      levelId,
      draft.installments.filter((inst) => inst.index !== index),
    );
  }

  async function saveLevel(levelId: string) {
    if (!year) return;
    const draft = drafts[levelId];
    if (!draft) return;

    const enrollmentFee = parseAmount(draft.enrollmentFee);
    if (enrollmentFee == null) {
      notify.error(t("invalidEnrollmentFee"));
      return;
    }
    const installments = draft.installments.map((inst) => {
      const amount = parseAmount(inst.amount);
      return {
        index: inst.index,
        amount,
        dueDate: inst.dueDate,
      };
    });
    if (installments.some((i) => i.amount == null || !i.dueDate)) {
      notify.error(t("invalidInstallments"));
      return;
    }

    setDrafts((prev) => ({
      ...prev,
      [levelId]: { ...prev[levelId], saving: true },
    }));
    try {
      const saved = await upsertTuitionSchedule({
        academicYearId: year.id,
        levelId,
        enrollmentFee,
        installments: installments.map((i) => ({
          index: i.index,
          amount: i.amount as number,
          dueDate: i.dueDate,
        })),
        currency: draft.currency || "XAF",
        schoolId,
      });
      setSchedulesByLevel((prev) => ({ ...prev, [levelId]: saved }));
      setDrafts((prev) => ({
        ...prev,
        [levelId]: {
          ...scheduleToDraft(saved),
          dirty: false,
          saving: false,
        },
      }));
      notify.success(t("saved"));
    } catch (error) {
      if (isAuthFailure(error)) return;
      notify.error(error instanceof ApiError ? error.message : t("saveError"));
      setDrafts((prev) => ({
        ...prev,
        [levelId]: { ...prev[levelId], saving: false },
      }));
    }
  }

  function renderLevelCard(level: LevelResponse) {
    const draft = drafts[level.id];
    if (!draft || !year) return null;
    const hasSchedule = Boolean(schedulesByLevel[level.id]);
    const expanded = expandedId === level.id;
    const label = localizedLabel(level.name, locale).trim() || level.code;
    const locked = Boolean(year.locked);

    return (
      <li
        key={level.id}
        className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] shadow-[var(--ios-shadow)]"
      >
        <button
          type="button"
          className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[var(--ios-fill)]/40"
          onClick={() =>
            setExpandedId((prev) => (prev === level.id ? null : level.id))
          }
        >
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold text-[var(--ios-label)]">
              {label}
            </p>
            <p className="mt-0.5 text-[12px] text-[var(--ios-secondary-label)]">
              {level.code}
              {" · "}
              {hasSchedule ? t("statusConfigured") : t("statusMissing")}
              {draft.dirty ? ` · ${t("statusDirty")}` : ""}
            </p>
          </div>
          <span className="shrink-0 text-[12px] font-semibold text-[var(--ios-blue)]">
            {expanded ? t("collapse") : hasSchedule ? t("edit") : t("create")}
          </span>
        </button>

        {expanded ? (
          <div className="space-y-4 border-t border-[var(--ios-separator)]/55 px-4 py-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-[var(--ios-secondary-label)]">
                  {t("enrollmentFee")}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={draft.enrollmentFee}
                  disabled={locked}
                  onChange={(e) =>
                    updateDraft(level.id, { enrollmentFee: e.target.value })
                  }
                  className="h-[var(--control-height-md)] rounded-[var(--radius-sm)] border border-[var(--ios-separator)] bg-[var(--ios-card)] px-3 text-[13px] text-[var(--ios-label)] outline-none focus-visible:shadow-[var(--focus-ring)]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-[var(--ios-secondary-label)]">
                  {t("currency")}
                </span>
                <input
                  type="text"
                  value={draft.currency}
                  disabled={locked}
                  onChange={(e) =>
                    updateDraft(level.id, { currency: e.target.value })
                  }
                  className="h-[var(--control-height-md)] rounded-[var(--radius-sm)] border border-[var(--ios-separator)] bg-[var(--ios-card)] px-3 text-[13px] text-[var(--ios-label)] outline-none focus-visible:shadow-[var(--focus-ring)]"
                />
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-semibold text-[var(--ios-label)]">
                  {t("installmentsTitle")}
                </p>
                {!locked && draft.installments.length < 12 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    leadingIcon={<Plus className="size-3.5" aria-hidden />}
                    onClick={() => addInstallment(level.id)}
                  >
                    {t("addInstallment")}
                  </Button>
                ) : null}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[320px] text-left text-[12px]">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wide text-[var(--ios-secondary-label)]">
                      <th className="pb-2 pr-2 font-medium">#</th>
                      <th className="pb-2 pr-2 font-medium">{t("amount")}</th>
                      <th className="pb-2 pr-2 font-medium">{t("dueDate")}</th>
                      <th className="pb-2 font-medium" />
                    </tr>
                  </thead>
                  <tbody>
                    {draft.installments.map((inst) => (
                      <tr key={inst.index} className="align-middle">
                        <td className="py-1.5 pr-2 font-medium text-[var(--ios-label)]">
                          {inst.index}
                        </td>
                        <td className="py-1.5 pr-2">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={inst.amount}
                            disabled={locked}
                            onChange={(e) => {
                              const next = draft.installments.map((row) =>
                                row.index === inst.index
                                  ? { ...row, amount: e.target.value }
                                  : row,
                              );
                              setInstallments(level.id, next);
                            }}
                            className="h-9 w-full min-w-[88px] rounded-[var(--radius-sm)] border border-[var(--ios-separator)] bg-[var(--ios-card)] px-2 text-[13px] outline-none focus-visible:shadow-[var(--focus-ring)]"
                          />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input
                            type="date"
                            value={inst.dueDate}
                            disabled={locked}
                            onChange={(e) => {
                              const next = draft.installments.map((row) =>
                                row.index === inst.index
                                  ? { ...row, dueDate: e.target.value }
                                  : row,
                              );
                              setInstallments(level.id, next);
                            }}
                            className="h-9 w-full min-w-[130px] rounded-[var(--radius-sm)] border border-[var(--ios-separator)] bg-[var(--ios-card)] px-2 text-[13px] outline-none focus-visible:shadow-[var(--focus-ring)]"
                          />
                        </td>
                        <td className="py-1.5 text-right">
                          {!locked && draft.installments.length > 1 ? (
                            <button
                              type="button"
                              aria-label={t("removeInstallment")}
                              className="pressable inline-flex size-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--ios-danger)] hover:bg-[var(--ios-danger-soft)]"
                              onClick={() =>
                                removeInstallment(level.id, inst.index)
                              }
                            >
                              <Trash2 className="size-3.5 stroke-[1.75]" />
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {!locked ? (
              <div className="flex justify-end">
                <Button
                  type="button"
                  loading={draft.saving}
                  disabled={!draft.dirty || draft.saving}
                  onClick={() => void saveLevel(level.id)}
                >
                  {t("save")}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </li>
    );
  }

  if (!authReady || bootLoading) {
    return (
      <div className="px-1 py-2">
        <PageSkeleton variant="home" />
      </div>
    );
  }

  if (!allowed) {
    return (
      <EmptyState
        title={t("forbiddenTitle")}
        description={t("forbiddenDescription")}
        icon={<AlertTriangle className="size-9 stroke-[1.5]" aria-hidden />}
      />
    );
  }

  return (
    <div className={embedded ? "space-y-3" : "space-y-5 slide-up md:space-y-6"}>
      {!embedded ? (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-[var(--ios-label)]">
              {t("title")}
            </h1>
            <p className="mt-1 max-w-2xl text-[13px] text-[var(--ios-secondary-label)]">
              {t("description")}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ios-fill)] px-3 py-1 text-[11px] font-medium text-[var(--ios-secondary-label)]">
            <Wallet className="size-3.5 stroke-[1.75]" aria-hidden />
            {t("badge")}
          </span>
        </div>
      ) : null}

      <section className="space-y-3">
        <div>
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
            {t("schedulesSectionTitle")}
          </h2>
          <p className="mt-1 text-[12px] text-[var(--ios-tertiary-label)]">
            {t("schedulesSectionHint")}
          </p>
        </div>

      {!year ? (
        <EmptyState
          title={t("yearEmpty")}
          description={t("yearHint")}
          icon={<Wallet className="size-9 stroke-[1.5]" aria-hidden />}
        />
      ) : levels.length === 0 ? (
        <EmptyState
          title={t("noLevelsTitle")}
          description={t("noLevelsDescription")}
          icon={<Wallet className="size-9 stroke-[1.5]" aria-hidden />}
        />
      ) : showTwoColumns ? (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
            <LevelColumn
              title={t("sectionFrancophone")}
              levels={francophoneLevels}
              emptyHint={t("sectionEmpty")}
              renderLevel={renderLevelCard}
            />
            <LevelColumn
              title={t("sectionAnglophone")}
              levels={anglophoneLevels}
              emptyHint={t("sectionEmpty")}
              renderLevel={renderLevelCard}
            />
          </div>
          {bilingualLevels.length > 0 ? (
            <LevelColumn
              title={t("sectionBilingual")}
              levels={bilingualLevels}
              emptyHint={t("sectionEmpty")}
              renderLevel={renderLevelCard}
            />
          ) : null}
        </div>
      ) : (
        <LevelColumn
          title={
            francophoneLevels.length > 0
              ? t("sectionFrancophone")
              : anglophoneLevels.length > 0
                ? t("sectionAnglophone")
                : bilingualLevels.length > 0
                  ? t("sectionBilingual")
                  : null
          }
          levels={
            francophoneLevels.length > 0
              ? [...francophoneLevels, ...bilingualLevels]
              : anglophoneLevels.length > 0
                ? [...anglophoneLevels, ...bilingualLevels]
                : bilingualLevels
          }
          emptyHint={t("sectionEmpty")}
          renderLevel={renderLevelCard}
        />
      )}
      </section>

      <section className="rounded-[var(--radius-lg)] border border-dashed border-[var(--ios-separator)]/70 bg-[var(--ios-fill)]/35 px-4 py-4">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
          {t("comingSoonTitle")}
        </h2>
        <p className="mt-1.5 max-w-2xl text-[13px] text-[var(--ios-secondary-label)]">
          {t("comingSoonHint")}
        </p>
      </section>
    </div>
  );
}

function LevelColumn({
  title,
  levels,
  emptyHint,
  renderLevel,
}: {
  title: string | null;
  levels: LevelResponse[];
  emptyHint: string;
  renderLevel: (level: LevelResponse) => ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-2.5">
      {title ? (
        <h3 className="text-[12px] font-semibold tracking-[-0.01em] text-[var(--ios-label)]">
          {title}
        </h3>
      ) : null}
      {levels.length === 0 ? (
        <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--ios-separator)]/70 px-3 py-6 text-center text-[12px] text-[var(--ios-tertiary-label)]">
          {emptyHint}
        </p>
      ) : (
        <ul className="space-y-3">{levels.map((level) => renderLevel(level))}</ul>
      )}
    </div>
  );
}
