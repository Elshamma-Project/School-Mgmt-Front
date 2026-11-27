"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Hash, StickyNote, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { IconInput } from "@/components/ui/icon-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  downloadEnrollmentReceiptPdf,
  recordFeePayment,
  type FeePaymentKind,
  type FeePaymentMethod,
  type StudentFeeAccountResponse,
} from "@/lib/api/fees";
import { notify } from "@/lib/ui/notify";
import { ApiError, isAuthFailure } from "@/types/api";

type TargetKey =
  | "ENROLLMENT"
  | "PENALTY"
  | `INSTALLMENT:${number}`
  | `EXTRA:${number}`;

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
  if (target === "PENALTY") {
    return Math.max(
      0,
      toNumber(account.penaltyTotalAccrued) - toNumber(account.penaltyPaid),
    );
  }
  const index = Number(target.split(":")[1]);
  if (target.startsWith("EXTRA:")) {
    const extra = (account.extraFees ?? []).find((i) => i.index === index);
    if (!extra) return 0;
    return Math.max(0, toNumber(extra.amount) - toNumber(extra.paidAmount));
  }
  const inst = account.installments.find((i) => i.index === index);
  if (!inst) return 0;
  return Math.max(0, toNumber(inst.amount) - toNumber(inst.paidAmount));
}

/** Q-68 / Q-80 / Q-81 : inscription → tranches → extras → pénalités. */
function nextPayableTarget(account: StudentFeeAccountResponse): TargetKey | null {
  const enrollmentRemaining = remainingDue(account, "ENROLLMENT");
  if (account.enrollmentFeeDue != null && enrollmentRemaining > 0) {
    return "ENROLLMENT";
  }
  for (const inst of [...account.installments].sort((a, b) => a.index - b.index)) {
    const key = `INSTALLMENT:${inst.index}` as TargetKey;
    if (remainingDue(account, key) > 0) return key;
  }
  for (const extra of [...(account.extraFees ?? [])].sort((a, b) => a.index - b.index)) {
    const key = `EXTRA:${extra.index}` as TargetKey;
    if (remainingDue(account, key) > 0) return key;
  }
  if (remainingDue(account, "PENALTY") > 0) {
    return "PENALTY";
  }
  return null;
}

function openBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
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

  const nextTarget = useMemo(
    () => (account ? nextPayableTarget(account) : null),
    [account],
  );

  const targets = useMemo(() => {
    if (!account || !nextTarget) {
      return [] as Array<{ value: TargetKey; label: string; remaining: number }>;
    }
    const remaining = remainingDue(account, nextTarget);
    let label: string;
    if (nextTarget === "ENROLLMENT") {
      label = t("detail.feeEnrollment");
    } else if (nextTarget === "PENALTY") {
      label = t("detail.feePenalty");
    } else if (nextTarget.startsWith("EXTRA:")) {
      const index = Number(nextTarget.split(":")[1]);
      const extra = (account.extraFees ?? []).find((e) => e.index === index);
      label =
        extra?.labelFr?.trim() ||
        extra?.code ||
        t("detail.feeExtra", { index });
    } else {
      label = t("detail.feeInstallment", {
        index: Number(nextTarget.split(":")[1]),
      });
    }
    return [{ value: nextTarget, label, remaining }];
  }, [account, nextTarget, t]);

  const [target, setTarget] = useState<TargetKey>("ENROLLMENT");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<FeePaymentMethod>("CASH");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lastEnrollmentPaymentId, setLastEnrollmentPaymentId] = useState<string | null>(
    null,
  );

  const isEnrollment = target === "ENROLLMENT";
  const isPenalty = target === "PENALTY";

  useEffect(() => {
    if (!open || !account) return;
    const preferred =
      (initialTarget && targets.some((row) => row.value === initialTarget)
        ? initialTarget
        : null) ??
      nextTarget ??
      "ENROLLMENT";
    setTarget(preferred);
    setAmount(String(remainingDue(account, preferred) || ""));
    setReference("");
    setNote("");
    setMethod(
      preferred === "ENROLLMENT" || preferred === "PENALTY" ? "CASH" : "BANK_TRANSFER",
    );
    setError(null);
    setLastEnrollmentPaymentId(null);
  }, [account, initialTarget, nextTarget, open, targets]);

  useEffect(() => {
    if (!open || !account) return;
    setAmount(String(remainingDue(account, target) || ""));
    setMethod(
      target === "ENROLLMENT" || target === "PENALTY" ? "CASH" : "BANK_TRANSFER",
    );
  }, [account, open, target]);

  async function submit() {
    if (!account || busy || !nextTarget) return;
    const due = remainingDue(account, target);
    const parsed = Number(amount.replace(",", "."));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError(t("detail.paymentInvalidAmount"));
      return;
    }
    if (parsed !== due) {
      setError(t("detail.paymentExactAmountRequired", { amount: due.toLocaleString() }));
      return;
    }
    if (target !== "ENROLLMENT" && target !== "PENALTY" && !reference.trim()) {
      setError(t("detail.paymentReferenceRequired"));
      return;
    }

    const kind: FeePaymentKind =
      target === "ENROLLMENT"
        ? "ENROLLMENT"
        : target === "PENALTY"
          ? "PENALTY"
          : target.startsWith("EXTRA:")
            ? "EXTRA"
            : "INSTALLMENT";
    const installmentIndex =
      target === "ENROLLMENT" || target === "PENALTY"
        ? null
        : Number(target.split(":")[1]);
    const paymentMethod: FeePaymentMethod =
      target === "ENROLLMENT" || target === "PENALTY" ? "CASH" : method;

    setBusy(true);
    setError(null);
    try {
      const payment = await recordFeePayment({
        academicYearId,
        studentId,
        kind,
        installmentIndex,
        amount: parsed,
        method: paymentMethod,
        reference: reference.trim() || null,
        note: note.trim() || null,
        schoolId,
      });
      notify.success(t("detail.paymentRecorded"));
      if (kind === "ENROLLMENT") {
        setLastEnrollmentPaymentId(payment.id);
      } else {
        onOpenChange(false);
      }
      onRecorded();
    } catch (err) {
      if (isAuthFailure(err)) return;
      if (err instanceof ApiError) setError(err.message);
      else setError(t("detail.paymentError"));
    } finally {
      setBusy(false);
    }
  }

  async function downloadReceipt() {
    if (!lastEnrollmentPaymentId || busy) return;
    setBusy(true);
    try {
      const blob = await downloadEnrollmentReceiptPdf(
        lastEnrollmentPaymentId,
        schoolId,
      );
      openBlob(blob, `recu-inscription-${lastEnrollmentPaymentId}.pdf`);
      notify.success(t("detail.receiptDownloaded"));
      onOpenChange(false);
    } catch (err) {
      if (isAuthFailure(err)) return;
      notify.error(
        err instanceof ApiError ? err.message : t("detail.receiptDownloadError"),
      );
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
      description={
        isEnrollment
          ? t("detail.paymentDescriptionEnrollment")
          : isPenalty
            ? t("detail.paymentDescriptionPenalty")
            : t("detail.paymentDescriptionInstallment")
      }
      icon={<Wallet className="size-5 stroke-[1.75]" aria-hidden />}
      size="lg"
      align="center"
      actions={
        lastEnrollmentPaymentId
          ? [
              {
                label: tCommon("close"),
                variant: "cancel",
                onClick: () => {
                  if (!busy) onOpenChange(false);
                },
              },
            ]
          : [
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
            ]
      }
    >
      <div className="flex flex-col gap-4">
        {lastEnrollmentPaymentId ? (
          <div className="space-y-3">
            <Alert tone="success" title={t("detail.paymentRecorded")} />
            <p className="text-[13px] text-[var(--ios-secondary-label)]">
              {t("detail.receiptHint")}
            </p>
            <Button
              type="button"
              leadingIcon={<Download className="size-4 stroke-[1.75]" aria-hidden />}
              onClick={() => void downloadReceipt()}
              disabled={busy}
            >
              {t("detail.downloadReceipt")}
            </Button>
          </div>
        ) : targets.length > 0 ? (
          <>
            <Field id="fee-payment-target" label={t("detail.paymentTarget")}>
              <div className="grid grid-cols-1 gap-2">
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

            <Alert
              tone="info"
              title={
                isEnrollment
                  ? t("detail.paymentSequentialEnrollment")
                  : isPenalty
                    ? t("detail.paymentSequentialPenalty")
                    : t("detail.paymentSequentialInstallment")
              }
            />

            <Field id="fee-payment-amount" label={t("detail.paymentAmount")}>
              <IconInput
                id="fee-payment-amount"
                inputMode="decimal"
                icon={<Hash className="size-4 stroke-[1.75]" />}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={busy}
              />
              <p className="mt-1 text-[11px] text-[var(--ios-tertiary-label)]">
                {t("detail.paymentExactAmountHint")}
              </p>
            </Field>

            {isEnrollment || isPenalty ? (
              <Field id="fee-payment-method" label={t("detail.paymentMethod")}>
                <SegmentedControl
                  value="CASH"
                  onChange={() => undefined}
                  ariaLabel={t("detail.paymentMethod")}
                  className="w-full flex-wrap"
                  options={[
                    { value: "CASH", label: t("detail.paymentMethods.CASH") },
                  ]}
                />
                <p className="mt-1 text-[11px] text-[var(--ios-tertiary-label)]">
                  {isPenalty
                    ? t("detail.paymentPenaltyCashHint")
                    : t("detail.paymentCashOnly")}
                </p>
              </Field>
            ) : (
              <Field id="fee-payment-method" label={t("detail.paymentMethod")}>
                <SegmentedControl
                  value={method}
                  onChange={(value) => setMethod(value as FeePaymentMethod)}
                  ariaLabel={t("detail.paymentMethod")}
                  className="w-full flex-wrap"
                  options={[
                    {
                      value: "BANK_TRANSFER",
                      label: t("detail.paymentMethods.BANK_TRANSFER"),
                    },
                    {
                      value: "MOBILE_MONEY",
                      label: t("detail.paymentMethods.MOBILE_MONEY"),
                    },
                    { value: "OTHER", label: t("detail.paymentMethods.OTHER") },
                  ]}
                />
              </Field>
            )}

            <Field
              id="fee-payment-reference"
              label={
                isEnrollment || isPenalty
                  ? t("detail.paymentReferenceOptional")
                  : t("detail.paymentReference")
              }
            >
              <IconInput
                id="fee-payment-reference"
                icon={<Hash className="size-4 stroke-[1.75]" />}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder={
                  isEnrollment || isPenalty
                    ? t("detail.paymentReferenceCashHint")
                    : t("detail.paymentReferenceHint")
                }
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
          </>
        ) : (
          <Alert tone="warning" title={t("detail.feesNoPayable")} />
        )}

        {error ? <Alert tone="danger" title={error} /> : null}
      </div>
    </Dialog>
  );
}
