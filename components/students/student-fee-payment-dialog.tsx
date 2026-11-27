"use client";

import { useEffect, useMemo, useState } from "react";
import { Hash, StickyNote, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { IconInput } from "@/components/ui/icon-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  recordFeePayment,
  type FeePaymentKind,
  type FeePaymentMethod,
  type StudentFeeAccountResponse,
} from "@/lib/api/fees";
import { notify } from "@/lib/ui/notify";
import { ApiError, isAuthFailure } from "@/types/api";

type TargetKey = "ENROLLMENT" | `INSTALLMENT:${number}`;

type StudentFeePaymentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId: string;
  academicYearId: string;
  schoolId?: string | null;
  account: StudentFeeAccountResponse | null;
  initialTarget?: TargetKey | null;
  onRecorded: () => void;
};

function toNumber(value: string | number | null | undefined): number {
  if (value == null || value === "") return 0;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function remainingDue(account: StudentFeeAccountResponse, target: TargetKey): number {
  if (target === "ENROLLMENT") {
    return Math.max(0, toNumber(account.enrollmentFeeDue) - toNumber(account.enrollmentFeePaid));
  }
  const index = Number(target.split(":")[1]);
  const inst = account.installments.find((i) => i.index === index);
  if (!inst) return 0;
  return Math.max(0, toNumber(inst.amount) - toNumber(inst.paidAmount));
}

export function StudentFeePaymentDialog({
  open,
  onOpenChange,
  studentId,
  academicYearId,
  schoolId,
  account,
  initialTarget,
  onRecorded,
}: StudentFeePaymentDialogProps) {
  const t = useTranslations("students");
  const tCommon = useTranslations("common");

  const targets = useMemo(() => {
    if (!account) return [] as Array<{ value: TargetKey; label: string; remaining: number }>;
    const rows: Array<{ value: TargetKey; label: string; remaining: number }> = [];
    if (account.enrollmentFeeDue != null) {
      rows.push({
        value: "ENROLLMENT",
        label: t("detail.feeEnrollment"),
        remaining: remainingDue(account, "ENROLLMENT"),
      });
    }
    for (const inst of account.installments) {
      const key = `INSTALLMENT:${inst.index}` as TargetKey;
      rows.push({
        value: key,
        label: t("detail.feeInstallment", { index: inst.index }),
        remaining: remainingDue(account, key),
      });
    }
    return rows;
  }, [account, t]);

  const [target, setTarget] = useState<TargetKey>("ENROLLMENT");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<FeePaymentMethod>("BANK_TRANSFER");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !account) return;
    const preferred =
      (initialTarget && targets.some((row) => row.value === initialTarget)
        ? initialTarget
        : null) ??
      targets.find((row) => row.remaining > 0)?.value ??
      targets[0]?.value ??
      "ENROLLMENT";
    setTarget(preferred);
    setAmount(String(remainingDue(account, preferred) || ""));
    setReference("");
    setNote("");
    setMethod("BANK_TRANSFER");
    setError(null);
  }, [account, initialTarget, open, targets]);

  useEffect(() => {
    if (!open || !account) return;
    setAmount(String(remainingDue(account, target) || ""));
  }, [account, open, target]);

  async function submit() {
    if (!account || busy) return;
    const parsed = Number(amount.replace(",", "."));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError(t("detail.paymentInvalidAmount"));
      return;
    }
    if (!reference.trim()) {
      setError(t("detail.paymentReferenceRequired"));
      return;
    }

    const kind: FeePaymentKind = target === "ENROLLMENT" ? "ENROLLMENT" : "INSTALLMENT";
    const installmentIndex =
      target === "ENROLLMENT" ? null : Number(target.split(":")[1]);

    setBusy(true);
    setError(null);
    try {
      await recordFeePayment({
        academicYearId,
        studentId,
        kind,
        installmentIndex,
        amount: parsed,
        method,
        reference: reference.trim(),
        note: note.trim() || null,
        schoolId,
      });
      notify.success(t("detail.paymentRecorded"));
      onOpenChange(false);
      onRecorded();
    } catch (err) {
      if (isAuthFailure(err)) return;
      if (err instanceof ApiError) setError(err.message);
      else setError(t("detail.paymentError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next);
      }}
      title={t("detail.paymentTitle")}
      description={t("detail.paymentDescription")}
      icon={<Wallet className="size-5 stroke-[1.75]" aria-hidden />}
      size="lg"
      align="center"
      actions={[
        {
          label: tCommon("cancel"),
          variant: "cancel",
          onClick: () => {
            if (!busy) onOpenChange(false);
          },
        },
        {
          label: busy ? t("detail.paymentSubmitting") : t("detail.paymentSubmit"),
          onClick: () => {
            if (!busy && targets.length > 0) void submit();
          },
          autoFocus: true,
        },
      ]}
    >
      <div className="flex flex-col gap-4">
        {targets.length > 0 ? (
          <Field id="fee-payment-target" label={t("detail.paymentTarget")}>
            <div className="grid grid-cols-2 gap-2">
              {targets.map((row) => (
                <button
                  key={row.value}
                  type="button"
                  onClick={() => setTarget(row.value)}
                  className={
                    target === row.value
                      ? "rounded-[var(--radius-md)] border border-[var(--ios-blue)] bg-[var(--ios-info-soft)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--ios-blue)]"
                      : "rounded-[var(--radius-md)] border border-[var(--ios-separator)]/70 bg-[var(--ios-card)] px-3 py-2.5 text-left text-[13px] text-[var(--ios-label)]"
                  }
                >
                  {row.label}
                  <span className="mt-0.5 block text-[11px] font-normal text-[var(--ios-secondary-label)]">
                    {t("detail.paymentRemaining", {
                      amount: row.remaining.toLocaleString(),
                    })}
                  </span>
                </button>
              ))}
            </div>
          </Field>
        ) : (
          <Alert tone="warning" title={t("detail.feesNoSchedule")} />
        )}

        <Field id="fee-payment-amount" label={t("detail.paymentAmount")}>
          <IconInput
            id="fee-payment-amount"
            inputMode="decimal"
            icon={<Hash className="size-4 stroke-[1.75]" />}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={busy}
          />
        </Field>

        <Field id="fee-payment-method" label={t("detail.paymentMethod")}>
          <SegmentedControl
            value={method}
            onChange={(value) => setMethod(value as FeePaymentMethod)}
            ariaLabel={t("detail.paymentMethod")}
            className="w-full flex-wrap"
            options={[
              { value: "BANK_TRANSFER", label: t("detail.paymentMethods.BANK_TRANSFER") },
              { value: "MOBILE_MONEY", label: t("detail.paymentMethods.MOBILE_MONEY") },
              { value: "CASH", label: t("detail.paymentMethods.CASH") },
              { value: "OTHER", label: t("detail.paymentMethods.OTHER") },
            ]}
          />
        </Field>

        <Field id="fee-payment-reference" label={t("detail.paymentReference")}>
          <IconInput
            id="fee-payment-reference"
            icon={<Hash className="size-4 stroke-[1.75]" />}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder={t("detail.paymentReferenceHint")}
            disabled={busy}
          />
        </Field>

        <Field id="fee-payment-note" label={t("detail.paymentNote")}>
          <IconInput
            id="fee-payment-note"
            icon={<StickyNote className="size-4 stroke-[1.75]" />}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={busy}
          />
        </Field>

        {error ? <Alert tone="danger" title={error} /> : null}
      </div>
    </Dialog>
  );
}
