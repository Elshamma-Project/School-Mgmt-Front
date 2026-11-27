"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, Plus, RefreshCw, Trash2, Wallet } from "lucide-react";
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
  getTuitionScheduleDefaults,
  listTuitionSchedules,
  suggestedExamFee,
  syncLevelScheduleFromDefaults,
  upsertTuitionSchedule,
  upsertTuitionScheduleDefaults,
  type TuitionScheduleDefaultsResponse,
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

type DraftExtraFee = {
  index: number;
  code: string;
  labelFr: string;
  labelEn: string;
  amount: string;
  dueDate: string;
};

type LevelDraft = {
  levelId: string;
  enrollmentFee: string;
  currency: string;
  installments: DraftInstallment[];
  extraFees: DraftExtraFee[];
  dirty: boolean;
  saving: boolean;
};

/** Espaces / espaces fines (fr-FR) utilisés comme séparateurs de milliers. */
const AMOUNT_GROUP_CHARS = /[\s\u00A0\u202F']/g;

function stripAmountGrouping(raw: string): string {
  return raw.replace(AMOUNT_GROUP_CHARS, "");
}

/** Affiche `50 000` pour faciliter la lecture pendant la saisie. */
function formatAmountGrouped(raw: string): string {
  const stripped = stripAmountGrouping(raw.trim()).replace(",", ".");
  if (!stripped) return "";
  const negative = stripped.startsWith("-");
  const body = (negative ? stripped.slice(1) : stripped).replace(/[^\d.]/g, "");
  if (!body) return negative ? "-" : "";
  const dot = body.indexOf(".");
  let intPart = dot >= 0 ? body.slice(0, dot) : body;
  const fracPart = dot >= 0 ? body.slice(dot + 1).replace(/\./g, "") : null;
  if (intPart === "" && fracPart != null) intPart = "0";
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const prefix = negative ? "-" : "";
  if (fracPart != null) return `${prefix}${grouped},${fracPart}`;
  return `${prefix}${grouped}`;
}

function amountToInput(value: string | number | null | undefined): string {
  if (value == null || value === "") return "";
  return formatAmountGrouped(String(value));
}

function parseAmount(raw: string): number | null {
  const normalized = stripAmountGrouping(raw.trim()).replace(",", ".");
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
    extraFees: [...(schedule.extraFees ?? [])]
      .sort((a, b) => a.index - b.index)
      .map((extra) => ({
        index: extra.index,
        code: extra.code ?? "",
        labelFr: extra.labelFr,
        labelEn: extra.labelEn,
        amount: amountToInput(extra.amount),
        dueDate: extra.dueDate,
      })),
  };
}

type DefaultsDraft = {
  enrollmentFee: string;
  currency: string;
  installments: DraftInstallment[];
};

function emptyDefaultsDraft(yearStart: string): DefaultsDraft {
  return {
    enrollmentFee: "25 000",
    currency: "XAF",
    installments: [1, 2, 3].map((index) => ({
      index,
      amount: "50 000",
      dueDate: defaultInstallmentDueDate(yearStart, index),
    })),
  };
}

function defaultsToDraft(defaults: TuitionScheduleDefaultsResponse): DefaultsDraft {
  return {
    enrollmentFee: amountToInput(defaults.enrollmentFee),
    currency: defaults.currency || "XAF",
    installments: [...defaults.installments]
      .sort((a, b) => a.index - b.index)
      .map((inst) => ({
        index: inst.index,
        amount: amountToInput(inst.amount),
        dueDate: inst.dueDate,
      })),
  };
}

function emptyDraft(
  levelId: string,
  yearStart: string,
  defaults?: DefaultsDraft | null,
): Omit<LevelDraft, "dirty" | "saving"> {
  const base = defaults ?? emptyDefaultsDraft(yearStart);
  return {
    levelId,
    enrollmentFee: base.enrollmentFee,
    currency: base.currency,
    installments: base.installments.map((inst) => ({ ...inst })),
    extraFees: [],
  };
}

function scheduleMatchesDefaults(
  schedule: TuitionScheduleResponse,
  defaults: DefaultsDraft,
): boolean {
  const enrollA = parseAmount(amountToInput(schedule.enrollmentFee));
  const enrollB = parseAmount(defaults.enrollmentFee);
  if (enrollA == null || enrollB == null || enrollA !== enrollB) return false;
  if ((schedule.currency || "XAF") !== (defaults.currency || "XAF")) return false;
  const a = [...schedule.installments].sort((x, y) => x.index - y.index);
  const b = [...defaults.installments].sort((x, y) => x.index - y.index);
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].index !== b[i].index) return false;
    if (a[i].dueDate !== b[i].dueDate) return false;
    const amtA = parseAmount(amountToInput(a[i].amount));
    const amtB = parseAmount(b[i].amount);
    if (amtA == null || amtB == null || amtA !== amtB) return false;
  }
  return true;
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
  const [defaultsDraft, setDefaultsDraft] = useState<DefaultsDraft | null>(null);
  const [defaultsDirty, setDefaultsDirty] = useState(false);
  const [defaultsSaving, setDefaultsSaving] = useState(false);
  const [defaultsSaved, setDefaultsSaved] = useState(false);
  const [syncingLevelId, setSyncingLevelId] = useState<string | null>(null);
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
        setDefaultsDraft(null);
        setDefaultsDirty(false);
        setDefaultsSaved(false);
        return;
      }

      const yearStartDate = currentYear.startDate;
      let byLevel: Record<string, TuitionScheduleResponse> = {};
      let loadedDefaults: DefaultsDraft | null = null;
      let hasSavedDefaults = false;
      try {
        const [schedules, defaults] = await Promise.all([
          listTuitionSchedules({
            academicYearId: currentYear.id,
            schoolId,
          }),
          getTuitionScheduleDefaults({
            academicYearId: currentYear.id,
            schoolId,
          }),
        ]);
        byLevel = {};
        for (const s of schedules) byLevel[s.levelId] = s;
        if (defaults) {
          loadedDefaults = defaultsToDraft(defaults);
          hasSavedDefaults = true;
        } else {
          loadedDefaults = emptyDefaultsDraft(yearStartDate);
        }
      } catch (schedulesError) {
        if (isAuthFailure(schedulesError)) return;
        notify.error(
          schedulesError instanceof ApiError
            ? schedulesError.message
            : t("loadError"),
        );
        loadedDefaults = emptyDefaultsDraft(yearStartDate);
      }
      setSchedulesByLevel(byLevel);
      setDefaultsDraft(loadedDefaults);
      // Premier passage : autoriser l’enregistrement du modèle proposé sans forcer une édition.
      setDefaultsDirty(!hasSavedDefaults);
      setDefaultsSaved(hasSavedDefaults);

      const nextDrafts: Record<string, LevelDraft> = {};
      for (const level of activeLevels) {
        const existing = byLevel[level.id];
        const base = existing
          ? scheduleToDraft(existing)
          : emptyDraft(level.id, yearStartDate, loadedDefaults);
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

  function setExtraFees(levelId: string, extraFees: DraftExtraFee[]) {
    const reindexed = extraFees.map((fee, i) => ({
      ...fee,
      index: i + 1,
    }));
    updateDraft(levelId, { extraFees: reindexed });
  }

  function addExtraFee(levelId: string, levelCode: string) {
    const draft = drafts[levelId];
    if (!draft || draft.extraFees.length >= 6) return;
    const suggestion = suggestedExamFee(levelCode);
    const index = draft.extraFees.length + 1;
    setExtraFees(levelId, [
      ...draft.extraFees,
      {
        index,
        code: suggestion?.code ?? "",
        labelFr: suggestion?.labelFr ?? "",
        labelEn: suggestion?.labelEn ?? "",
        amount: "0",
        dueDate: defaultInstallmentDueDate(yearStart, Math.max(index + 3, 6)),
      },
    ]);
  }

  function removeExtraFee(levelId: string, index: number) {
    const draft = drafts[levelId];
    if (!draft) return;
    setExtraFees(
      levelId,
      draft.extraFees.filter((fee) => fee.index !== index),
    );
  }

  function patchDefaults(patch: Partial<DefaultsDraft>) {
    setDefaultsDraft((prev) => {
      if (!prev) return prev;
      return { ...prev, ...patch };
    });
    setDefaultsDirty(true);
  }

  function setDefaultsInstallments(installments: DraftInstallment[]) {
    const reindexed = installments.map((inst, i) => ({
      ...inst,
      index: i + 1,
    }));
    patchDefaults({ installments: reindexed });
  }

  async function saveDefaults() {
    if (!year || !defaultsDraft) return;
    const enrollmentFee = parseAmount(defaultsDraft.enrollmentFee);
    if (enrollmentFee == null) {
      notify.error(t("invalidEnrollmentFee"));
      return;
    }
    const installments = defaultsDraft.installments.map((inst) => {
      const amount = parseAmount(inst.amount);
      return { index: inst.index, amount, dueDate: inst.dueDate };
    });
    if (installments.some((i) => i.amount == null || !i.dueDate)) {
      notify.error(t("invalidInstallments"));
      return;
    }

    const seedLevelIds = levels
      .filter((level) => !schedulesByLevel[level.id])
      .map((level) => level.id);

    setDefaultsSaving(true);
    try {
      const saved = await upsertTuitionScheduleDefaults({
        academicYearId: year.id,
        enrollmentFee,
        installments: installments.map((i) => ({
          index: i.index,
          amount: i.amount as number,
          dueDate: i.dueDate,
        })),
        currency: defaultsDraft.currency || "XAF",
        seedLevelIds,
        schoolId,
      });
      const nextDefaults = defaultsToDraft(saved);
      setDefaultsDraft(nextDefaults);
      setDefaultsDirty(false);
      setDefaultsSaved(true);

      // Recharge les barèmes amorcés automatiquement.
      const schedules = await listTuitionSchedules({
        academicYearId: year.id,
        schoolId,
      });
      const byLevel: Record<string, TuitionScheduleResponse> = {};
      for (const s of schedules) byLevel[s.levelId] = s;
      setSchedulesByLevel(byLevel);

      setDrafts((prev) => {
        const next = { ...prev };
        for (const level of levels) {
          const existing = byLevel[level.id];
          if (existing) {
            next[level.id] = {
              ...scheduleToDraft(existing),
              dirty: false,
              saving: false,
            };
          } else if (!next[level.id]?.dirty) {
            next[level.id] = {
              ...emptyDraft(level.id, year.startDate, nextDefaults),
              dirty: false,
              saving: false,
            };
          }
        }
        return next;
      });

      const seeded = saved.seededLevelIds?.length ?? 0;
      notify.success(
        seeded > 0 ? t("defaultsSavedSeeded", { count: seeded }) : t("defaultsSaved"),
      );
    } catch (error) {
      if (isAuthFailure(error)) return;
      notify.error(error instanceof ApiError ? error.message : t("defaultsSaveError"));
    } finally {
      setDefaultsSaving(false);
    }
  }

  async function syncLevel(levelId: string) {
    if (!year || !defaultsSaved) {
      notify.error(t("defaultsRequiredFirst"));
      return;
    }
    setSyncingLevelId(levelId);
    try {
      const saved = await syncLevelScheduleFromDefaults({
        academicYearId: year.id,
        levelId,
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
      notify.success(t("syncedToDefaults"));
    } catch (error) {
      if (isAuthFailure(error)) return;
      notify.error(error instanceof ApiError ? error.message : t("syncError"));
    } finally {
      setSyncingLevelId(null);
    }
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
    const extraFees = draft.extraFees.map((fee) => {
      const amount = parseAmount(fee.amount);
      return {
        index: fee.index,
        code: fee.code.trim() || null,
        labelFr: fee.labelFr.trim(),
        labelEn: fee.labelEn.trim(),
        amount,
        dueDate: fee.dueDate,
      };
    });
    if (
      extraFees.some(
        (f) =>
          f.amount == null ||
          !f.dueDate ||
          !f.labelFr ||
          !f.labelEn,
      )
    ) {
      notify.error(t("invalidExtraFees"));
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
        extraFees: extraFees.map((f) => ({
          index: f.index,
          code: f.code,
          labelFr: f.labelFr,
          labelEn: f.labelEn,
          amount: f.amount as number,
          dueDate: f.dueDate,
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
    const schedule = schedulesByLevel[level.id];
    const hasSchedule = Boolean(schedule);
    const expanded = expandedId === level.id;
    const label = localizedLabel(level.name, locale).trim() || level.code;
    const locked = Boolean(year.locked);
    const divergesFromDefaults =
      Boolean(defaultsSaved && defaultsDraft && schedule) &&
      !scheduleMatchesDefaults(schedule!, defaultsDraft!);
    const syncing = syncingLevelId === level.id;

    return (
      <li
        key={level.id}
        className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] shadow-[var(--ios-shadow)]"
      >
        <div className="flex items-stretch gap-1">
          <button
            type="button"
            className="flex min-w-0 flex-1 items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[var(--ios-fill)]/40"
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
                {divergesFromDefaults ? ` · ${t("statusCustomized")}` : ""}
              </p>
            </div>
            <span className="shrink-0 text-[12px] font-semibold text-[var(--ios-blue)]">
              {expanded ? t("collapse") : hasSchedule ? t("edit") : t("create")}
            </span>
          </button>
          {!locked && divergesFromDefaults ? (
            <button
              type="button"
              title={t("syncToDefaults")}
              aria-label={t("syncToDefaults")}
              disabled={syncing}
              className="pressable m-2 inline-flex size-9 shrink-0 items-center justify-center self-center rounded-[var(--radius-md)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] text-[var(--ios-blue)] shadow-[var(--ios-shadow)] hover:bg-[var(--ios-fill)]/50 disabled:opacity-40"
              onClick={(e) => {
                e.stopPropagation();
                void syncLevel(level.id);
              }}
            >
              <RefreshCw
                className={`size-3.5 stroke-[1.75] ${syncing ? "animate-spin" : ""}`}
                aria-hidden
              />
            </button>
          ) : null}
        </div>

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
                    updateDraft(level.id, {
                      enrollmentFee: formatAmountGrouped(e.target.value),
                    })
                  }
                  className="h-[var(--control-height-md)] rounded-[var(--radius-sm)] border border-[var(--ios-separator)] bg-[var(--ios-card)] px-3 text-[13px] tabular-nums text-[var(--ios-label)] outline-none focus-visible:shadow-[var(--focus-ring)]"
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
                              const amount = formatAmountGrouped(e.target.value);
                              const next = draft.installments.map((row) =>
                                row.index === inst.index ? { ...row, amount } : row,
                              );
                              setInstallments(level.id, next);
                            }}
                            className="h-9 w-full min-w-[88px] rounded-[var(--radius-sm)] border border-[var(--ios-separator)] bg-[var(--ios-card)] px-2 text-[13px] tabular-nums outline-none focus-visible:shadow-[var(--focus-ring)]"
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

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-[var(--ios-label)]">
                    {t("extraFeesTitle")}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--ios-tertiary-label)]">
                    {t("extraFeesHint")}
                    {suggestedExamFee(level.code)
                      ? ` · ${t("extraFeesSuggestion", {
                          exam: suggestedExamFee(level.code)!.code,
                        })}`
                      : ""}
                  </p>
                </div>
                {!locked && draft.extraFees.length < 6 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    leadingIcon={<Plus className="size-3.5" aria-hidden />}
                    onClick={() => addExtraFee(level.id, level.code)}
                  >
                    {t("addExtraFee")}
                  </Button>
                ) : null}
              </div>

              {draft.extraFees.length === 0 ? (
                <p className="text-[12px] text-[var(--ios-secondary-label)]">
                  {t("extraFeesEmpty")}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-[12px]">
                    <thead>
                      <tr className="text-[11px] uppercase tracking-wide text-[var(--ios-secondary-label)]">
                        <th className="pb-2 pr-2 font-medium">{t("extraFeeCode")}</th>
                        <th className="pb-2 pr-2 font-medium">{t("extraFeeLabelFr")}</th>
                        <th className="pb-2 pr-2 font-medium">{t("extraFeeLabelEn")}</th>
                        <th className="pb-2 pr-2 font-medium">{t("amount")}</th>
                        <th className="pb-2 pr-2 font-medium">{t("dueDate")}</th>
                        <th className="pb-2 font-medium" />
                      </tr>
                    </thead>
                    <tbody>
                      {draft.extraFees.map((fee) => (
                        <tr key={fee.index} className="align-middle">
                          <td className="py-1.5 pr-2">
                            <input
                              type="text"
                              value={fee.code}
                              disabled={locked}
                              onChange={(e) => {
                                const code = e.target.value.toUpperCase();
                                setExtraFees(
                                  level.id,
                                  draft.extraFees.map((row) =>
                                    row.index === fee.index ? { ...row, code } : row,
                                  ),
                                );
                              }}
                              className="h-9 w-full min-w-[72px] rounded-[var(--radius-sm)] border border-[var(--ios-separator)] bg-[var(--ios-card)] px-2 text-[13px] outline-none focus-visible:shadow-[var(--focus-ring)]"
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="text"
                              value={fee.labelFr}
                              disabled={locked}
                              onChange={(e) => {
                                const labelFr = e.target.value;
                                setExtraFees(
                                  level.id,
                                  draft.extraFees.map((row) =>
                                    row.index === fee.index ? { ...row, labelFr } : row,
                                  ),
                                );
                              }}
                              className="h-9 w-full min-w-[100px] rounded-[var(--radius-sm)] border border-[var(--ios-separator)] bg-[var(--ios-card)] px-2 text-[13px] outline-none focus-visible:shadow-[var(--focus-ring)]"
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="text"
                              value={fee.labelEn}
                              disabled={locked}
                              onChange={(e) => {
                                const labelEn = e.target.value;
                                setExtraFees(
                                  level.id,
                                  draft.extraFees.map((row) =>
                                    row.index === fee.index ? { ...row, labelEn } : row,
                                  ),
                                );
                              }}
                              className="h-9 w-full min-w-[100px] rounded-[var(--radius-sm)] border border-[var(--ios-separator)] bg-[var(--ios-card)] px-2 text-[13px] outline-none focus-visible:shadow-[var(--focus-ring)]"
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="text"
                              inputMode="decimal"
                              value={fee.amount}
                              disabled={locked}
                              onChange={(e) => {
                                const amount = formatAmountGrouped(e.target.value);
                                setExtraFees(
                                  level.id,
                                  draft.extraFees.map((row) =>
                                    row.index === fee.index ? { ...row, amount } : row,
                                  ),
                                );
                              }}
                              className="h-9 w-full min-w-[88px] rounded-[var(--radius-sm)] border border-[var(--ios-separator)] bg-[var(--ios-card)] px-2 text-[13px] tabular-nums outline-none focus-visible:shadow-[var(--focus-ring)]"
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="date"
                              value={fee.dueDate}
                              disabled={locked}
                              onChange={(e) => {
                                const dueDate = e.target.value;
                                setExtraFees(
                                  level.id,
                                  draft.extraFees.map((row) =>
                                    row.index === fee.index ? { ...row, dueDate } : row,
                                  ),
                                );
                              }}
                              className="h-9 w-full min-w-[130px] rounded-[var(--radius-sm)] border border-[var(--ios-separator)] bg-[var(--ios-card)] px-2 text-[13px] outline-none focus-visible:shadow-[var(--focus-ring)]"
                            />
                          </td>
                          <td className="py-1.5 text-right">
                            {!locked ? (
                              <button
                                type="button"
                                aria-label={t("removeExtraFee")}
                                className="pressable inline-flex size-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--ios-danger)] hover:bg-[var(--ios-danger-soft)]"
                                onClick={() => removeExtraFee(level.id, fee.index)}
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
              )}
            </div>

            {!locked ? (
              <div className="flex flex-wrap items-center justify-end gap-2">
                {divergesFromDefaults ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    loading={syncing}
                    leadingIcon={<RefreshCw className="size-3.5" aria-hidden />}
                    onClick={() => void syncLevel(level.id)}
                  >
                    {t("syncToDefaults")}
                  </Button>
                ) : null}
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
      <section className="space-y-3">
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
      ) : (
        <div className="space-y-4">
          {defaultsDraft ? (
            <div className="space-y-3 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] p-4 shadow-[var(--ios-shadow)]">
              <div>
                <h2 className="text-[13px] font-semibold text-[var(--ios-label)]">
                  {t("defaultsTitle")}
                </h2>
                <p className="mt-1 text-[12px] text-[var(--ios-tertiary-label)]">
                  {t("defaultsHint")}
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-[var(--ios-secondary-label)]">
                    {t("enrollmentFee")}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={defaultsDraft.enrollmentFee}
                    disabled={Boolean(year.locked)}
                    onChange={(e) =>
                      patchDefaults({
                        enrollmentFee: formatAmountGrouped(e.target.value),
                      })
                    }
                    className="h-[var(--control-height-md)] rounded-[var(--radius-sm)] border border-[var(--ios-separator)] bg-[var(--ios-card)] px-3 text-[13px] tabular-nums text-[var(--ios-label)] outline-none focus-visible:shadow-[var(--focus-ring)]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-[var(--ios-secondary-label)]">
                    {t("currency")}
                  </span>
                  <input
                    type="text"
                    value={defaultsDraft.currency}
                    disabled={Boolean(year.locked)}
                    onChange={(e) => patchDefaults({ currency: e.target.value })}
                    className="h-[var(--control-height-md)] rounded-[var(--radius-sm)] border border-[var(--ios-separator)] bg-[var(--ios-card)] px-3 text-[13px] text-[var(--ios-label)] outline-none focus-visible:shadow-[var(--focus-ring)]"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-semibold text-[var(--ios-label)]">
                    {t("installmentsTitle")}
                  </p>
                  {!year.locked && defaultsDraft.installments.length < 12 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      leadingIcon={<Plus className="size-3.5" aria-hidden />}
                      onClick={() => {
                        const index = defaultsDraft.installments.length + 1;
                        setDefaultsInstallments([
                          ...defaultsDraft.installments,
                          {
                            index,
                            amount: "0",
                            dueDate: defaultInstallmentDueDate(year.startDate, index),
                          },
                        ]);
                      }}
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
                      {defaultsDraft.installments.map((inst) => (
                        <tr key={inst.index} className="align-middle">
                          <td className="py-1.5 pr-2 font-medium text-[var(--ios-label)]">
                            {inst.index}
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="text"
                              inputMode="decimal"
                              value={inst.amount}
                              disabled={Boolean(year.locked)}
                              onChange={(e) => {
                                const amount = formatAmountGrouped(e.target.value);
                                setDefaultsInstallments(
                                  defaultsDraft.installments.map((row) =>
                                    row.index === inst.index ? { ...row, amount } : row,
                                  ),
                                );
                              }}
                              className="h-9 w-full min-w-[88px] rounded-[var(--radius-sm)] border border-[var(--ios-separator)] bg-[var(--ios-card)] px-2 text-[13px] tabular-nums outline-none focus-visible:shadow-[var(--focus-ring)]"
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="date"
                              value={inst.dueDate}
                              disabled={Boolean(year.locked)}
                              onChange={(e) => {
                                const dueDate = e.target.value;
                                setDefaultsInstallments(
                                  defaultsDraft.installments.map((row) =>
                                    row.index === inst.index ? { ...row, dueDate } : row,
                                  ),
                                );
                              }}
                              className="h-9 w-full min-w-[130px] rounded-[var(--radius-sm)] border border-[var(--ios-separator)] bg-[var(--ios-card)] px-2 text-[13px] outline-none focus-visible:shadow-[var(--focus-ring)]"
                            />
                          </td>
                          <td className="py-1.5 text-right">
                            {!year.locked && defaultsDraft.installments.length > 1 ? (
                              <button
                                type="button"
                                aria-label={t("removeInstallment")}
                                className="pressable inline-flex size-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--ios-danger)] hover:bg-[var(--ios-danger-soft)]"
                                onClick={() =>
                                  setDefaultsInstallments(
                                    defaultsDraft.installments.filter(
                                      (row) => row.index !== inst.index,
                                    ),
                                  )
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

              {!year.locked ? (
                <div className="flex justify-end">
                  <Button
                    type="button"
                    loading={defaultsSaving}
                    disabled={!defaultsDirty || defaultsSaving}
                    onClick={() => void saveDefaults()}
                  >
                    {t("defaultsSave")}
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          {showTwoColumns ? (
            <>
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
            </>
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
        </div>
      )}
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
