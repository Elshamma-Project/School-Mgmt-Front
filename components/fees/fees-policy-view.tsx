"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { IconInput } from "@/components/ui/icon-input";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { Switch } from "@/components/ui/switch";
import {
  getFeesPolicy,
  updateFeesPolicy,
  type FeesPolicyResponse,
} from "@/lib/api/fees";
import { notify } from "@/lib/ui/notify";
import { useAuthStore } from "@/stores/auth-store";
import { ApiError, isAuthFailure } from "@/types/api";

type Draft = {
  reminderDaysBeforeDue: number[];
  remindOnDueDate: boolean;
  weeklyPenaltyAmount: string;
  currency: string;
  maxInsolvencyGraceDays: string;
  exclusionEnabled: boolean;
  exclusionWarningDaysBefore: string;
  active: boolean;
  dirty: boolean;
  saving: boolean;
};

function toDraft(policy: FeesPolicyResponse): Draft {
  return {
    reminderDaysBeforeDue: [...policy.reminderDaysBeforeDue].sort((a, b) => b - a),
    remindOnDueDate: policy.remindOnDueDate,
    weeklyPenaltyAmount: String(policy.weeklyPenaltyAmount),
    currency: policy.currency || "XAF",
    maxInsolvencyGraceDays: String(policy.maxInsolvencyGraceDays),
    exclusionEnabled: policy.exclusionEnabled,
    exclusionWarningDaysBefore: String(policy.exclusionWarningDaysBefore),
    active: policy.active,
    dirty: false,
    saving: false,
  };
}

export function FeesPolicyView() {
  const t = useTranslations("fees");
  const schoolId = useAuthStore((s) => s.user?.schoolId);

  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [newDay, setNewDay] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const policy = await getFeesPolicy(schoolId);
      setDraft(toDraft(policy));
    } catch (err) {
      if (isAuthFailure(err)) return;
      setError(err instanceof ApiError ? err.message : t("policyLoadError"));
    } finally {
      setLoading(false);
    }
  }, [schoolId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  function patch(partial: Partial<Draft>) {
    setDraft((prev) => (prev ? { ...prev, ...partial, dirty: true } : prev));
  }

  function addReminderDay() {
    if (!draft) return;
    const n = Number(newDay);
    if (!Number.isInteger(n) || n < 0 || n > 60) {
      notify.error(t("policyInvalidDay"));
      return;
    }
    if (draft.reminderDaysBeforeDue.includes(n)) {
      setNewDay("");
      return;
    }
    patch({
      reminderDaysBeforeDue: [...draft.reminderDaysBeforeDue, n].sort((a, b) => b - a),
    });
    setNewDay("");
  }

  function removeReminderDay(day: number) {
    if (!draft || draft.reminderDaysBeforeDue.length <= 1) return;
    patch({
      reminderDaysBeforeDue: draft.reminderDaysBeforeDue.filter((d) => d !== day),
    });
  }

  async function save() {
    if (!draft || draft.saving) return;
    const weekly = Number(draft.weeklyPenaltyAmount.replace(",", "."));
    const grace = Number(draft.maxInsolvencyGraceDays);
    const warn = Number(draft.exclusionWarningDaysBefore);
    if (!Number.isFinite(weekly) || weekly < 0) {
      notify.error(t("policyInvalidPenalty"));
      return;
    }
    if (!Number.isInteger(grace) || grace < 1 || grace > 365) {
      notify.error(t("policyInvalidGrace"));
      return;
    }
    if (!Number.isInteger(warn) || warn < 0 || warn > grace) {
      notify.error(t("policyInvalidWarning"));
      return;
    }
    if (draft.reminderDaysBeforeDue.length === 0) {
      notify.error(t("policyInvalidDay"));
      return;
    }

    setDraft({ ...draft, saving: true });
    try {
      const saved = await updateFeesPolicy({
        reminderDaysBeforeDue: draft.reminderDaysBeforeDue,
        remindOnDueDate: draft.remindOnDueDate,
        weeklyPenaltyAmount: weekly,
        currency: draft.currency || "XAF",
        maxInsolvencyGraceDays: grace,
        exclusionEnabled: draft.exclusionEnabled,
        exclusionWarningDaysBefore: warn,
        active: draft.active,
        schoolId,
      });
      setDraft(toDraft(saved));
      notify.success(t("policySaved"));
    } catch (err) {
      if (isAuthFailure(err)) return;
      notify.error(err instanceof ApiError ? err.message : t("policySaveError"));
      setDraft((prev) => (prev ? { ...prev, saving: false } : prev));
    }
  }

  if (loading) {
    return (
      <div className="px-1 py-2">
        <PageSkeleton variant="home" />
      </div>
    );
  }

  if (!draft) {
    return (
      <Alert tone="danger" title={error ?? t("policyLoadError")} />
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ios-secondary-label)]">
          {t("policySectionTitle")}
        </h2>
        <p className="mt-1 max-w-2xl text-[12px] text-[var(--ios-tertiary-label)]">
          {t("policySectionHint")}
        </p>
      </div>

      <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] p-4 shadow-[var(--ios-shadow)]">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--ios-info-soft)] text-[var(--ios-blue)]">
            <Bell className="size-4 stroke-[1.75]" aria-hidden />
          </span>
          <div className="min-w-0 flex-1 space-y-3">
            <p className="text-[14px] font-semibold text-[var(--ios-label)]">
              {t("policyRemindersTitle")}
            </p>
            <p className="text-[12px] text-[var(--ios-secondary-label)]">
              {t("policyRemindersHint")}
            </p>
            <div className="flex flex-wrap gap-2">
              {draft.reminderDaysBeforeDue.map((day) => (
                <span
                  key={day}
                  className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--ios-separator)]/70 bg-[var(--ios-fill)]/50 px-2.5 py-1.5 text-[12px] font-medium text-[var(--ios-label)]"
                >
                  J−{day}
                  <button
                    type="button"
                    className="text-[var(--ios-secondary-label)] hover:text-[var(--ios-red)]"
                    aria-label={t("policyRemoveDay")}
                    onClick={() => removeReminderDay(day)}
                    disabled={draft.reminderDaysBeforeDue.length <= 1 || draft.saving}
                  >
                    <Trash2 className="size-3.5 stroke-[1.75]" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <Field id="fees-policy-new-day" label={t("policyAddDayLabel")}>
                <IconInput
                  id="fees-policy-new-day"
                  inputMode="numeric"
                  value={newDay}
                  onChange={(e) => setNewDay(e.target.value)}
                  placeholder="15"
                  disabled={draft.saving}
                />
              </Field>
              <Button
                type="button"
                variant="secondary"
                leadingIcon={<Plus className="size-4 stroke-[1.75]" aria-hidden />}
                onClick={addReminderDay}
                disabled={draft.saving}
              >
                {t("policyAddDay")}
              </Button>
            </div>
            <label className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--ios-separator)]/55 px-3 py-2.5">
              <span className="text-[13px] text-[var(--ios-label)]">
                {t("policyRemindOnDue")}
              </span>
              <Switch
                checked={draft.remindOnDueDate}
                onCheckedChange={(v) => patch({ remindOnDueDate: v })}
                disabled={draft.saving}
              />
            </label>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <Field id="fees-policy-penalty" label={t("policyWeeklyPenalty")}>
          <IconInput
            id="fees-policy-penalty"
            inputMode="decimal"
            value={draft.weeklyPenaltyAmount}
            onChange={(e) => patch({ weeklyPenaltyAmount: e.target.value })}
            disabled={draft.saving}
          />
          <p className="mt-1 text-[11px] text-[var(--ios-tertiary-label)]">
            {t("policyWeeklyPenaltyHint", { currency: draft.currency })}
          </p>
        </Field>
        <Field id="fees-policy-currency" label={t("currency")}>
          <IconInput
            id="fees-policy-currency"
            value={draft.currency}
            onChange={(e) => patch({ currency: e.target.value.toUpperCase() })}
            disabled={draft.saving}
          />
        </Field>
        <Field id="fees-policy-grace" label={t("policyGraceDays")}>
          <IconInput
            id="fees-policy-grace"
            inputMode="numeric"
            value={draft.maxInsolvencyGraceDays}
            onChange={(e) => patch({ maxInsolvencyGraceDays: e.target.value })}
            disabled={draft.saving}
          />
        </Field>
        <Field id="fees-policy-warn" label={t("policyExclusionWarning")}>
          <IconInput
            id="fees-policy-warn"
            inputMode="numeric"
            value={draft.exclusionWarningDaysBefore}
            onChange={(e) => patch({ exclusionWarningDaysBefore: e.target.value })}
            disabled={draft.saving}
          />
        </Field>
      </section>

      <label className="flex items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] px-4 py-3 shadow-[var(--ios-shadow)]">
        <div>
          <p className="text-[13px] font-medium text-[var(--ios-label)]">
            {t("policyExclusionEnabled")}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--ios-secondary-label)]">
            {t("policyExclusionEnabledHint")}
          </p>
        </div>
        <Switch
          checked={draft.exclusionEnabled}
          onCheckedChange={(v) => patch({ exclusionEnabled: v })}
          disabled={draft.saving}
        />
      </label>

      <label className="flex items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--ios-separator)]/55 bg-[var(--ios-card)] px-4 py-3 shadow-[var(--ios-shadow)]">
        <div>
          <p className="text-[13px] font-medium text-[var(--ios-label)]">
            {t("policyActive")}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--ios-secondary-label)]">
            {t("policyActiveHint")}
          </p>
        </div>
        <Switch
          checked={draft.active}
          onCheckedChange={(v) => patch({ active: v })}
          disabled={draft.saving}
        />
      </label>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {draft.dirty ? (
          <span className="mr-auto text-[12px] text-[var(--ios-secondary-label)]">
            {t("statusDirty")}
          </span>
        ) : null}
        <Button type="button" onClick={() => void save()} disabled={!draft.dirty || draft.saving}>
          {draft.saving ? t("policySaving") : t("save")}
        </Button>
      </div>
    </div>
  );
}
