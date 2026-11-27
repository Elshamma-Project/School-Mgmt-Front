"use client";

import { useEffect, useState } from "react";
import { Ban } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import {
  voidFeePayment,
  type FeePaymentResponse,
} from "@/lib/api/fees";
import { notify } from "@/lib/ui/notify";
import { ApiError, isAuthFailure } from "@/types/api";

type StudentFeeVoidPaymentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payment: FeePaymentResponse | null;
  schoolId?: string | null;
  currency?: string | null;
  onVoided: () => void;
  paymentLabel: string;
};

/** Q-76 — annulation d’une écriture (motif obligatoire). */
export function StudentFeeVoidPaymentDialog({
  open,
  onOpenChange,
  payment,
  schoolId,
  currency,
  onVoided,
  paymentLabel,
}: StudentFeeVoidPaymentDialogProps) {
  const t = useTranslations("students");
  const tCommon = useTranslations("common");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setReason("");
    setError(null);
  }, [open, payment?.id]);

  async function submit() {
    if (!payment || busy) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setError(t("detail.voidReasonRequired"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await voidFeePayment(payment.id, { reason: trimmed, schoolId });
      notify.success(t("detail.voidRecorded"));
      onOpenChange(false);
      onVoided();
    } catch (err) {
      if (isAuthFailure(err)) return;
      if (err instanceof ApiError) setError(err.message);
      else setError(t("detail.voidError"));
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
      title={t("detail.voidTitle")}
      description={t("detail.voidDescription")}
      icon={<Ban className="size-5 stroke-[1.75]" aria-hidden />}
      size="md"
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
          label: busy ? t("detail.voidSubmitting") : t("detail.voidSubmit"),
          onClick: () => {
            if (!busy) void submit();
          },
          autoFocus: true,
        },
      ]}
    >
      <div className="flex flex-col gap-4">
        {payment ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--ios-separator)]/70 bg-[var(--ios-fill)]/40 px-3 py-2.5 text-[13px]">
            <p className="font-medium text-[var(--ios-label)]">{paymentLabel}</p>
            <p className="mt-0.5 tabular-nums text-[var(--ios-secondary-label)]">
              {Number(payment.amount).toLocaleString()} {currency || "XAF"}
              {payment.reference ? ` · ${payment.reference}` : ""}
            </p>
          </div>
        ) : null}

        <Field id="fee-void-reason" label={t("detail.voidReason")} error={error ?? undefined}>
          <textarea
            id="fee-void-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            disabled={busy}
            className="w-full resize-y rounded-[var(--radius-md)] border border-[var(--ios-separator)] bg-[var(--ios-card)] px-3 py-2 text-[13px] text-[var(--ios-label)] outline-none focus:border-[var(--ios-blue)]"
            placeholder={t("detail.voidReasonPlaceholder")}
          />
        </Field>

        <Alert tone="warning" title={t("detail.voidWarning")} />
      </div>
    </Dialog>
  );
}
