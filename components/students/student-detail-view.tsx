"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, AtSign, Hash, Phone, Power, PowerOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { StaffSexMark } from "@/components/staff/staff-sex-mark";
import { StudentInitialsAvatar } from "@/components/students/student-initials-avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailRow } from "@/components/ui/detail-row";
import { EmptyState } from "@/components/ui/empty-state";
import { GroupedList, GroupedListItem } from "@/components/ui/grouped-list";
import { Skeleton } from "@/components/ui/skeleton";
import { HubStatusPill } from "@/components/workspace/hub-chrome";
import { useRouter } from "@/i18n/navigation";
import {
  deactivateStudent,
  getStudent,
  reactivateStudent,
  type StudentResponse,
} from "@/lib/api/student";
import { userHasCapability } from "@/lib/auth/permissions";
import { getRoleHomePath } from "@/lib/auth/workspaces";
import { ageFromDateOfBirth } from "@/lib/students/age";
import { studentListPath } from "@/lib/students/routes";
import { notify } from "@/lib/ui/notify";
import { useAuthStore } from "@/stores/auth-store";
import { ApiError, isAuthFailure } from "@/types/api";
import { primaryRole } from "@/types/auth";

type StudentDetailViewProps = {
  id: string;
};

export function StudentDetailView({ id }: StudentDetailViewProps) {
  const t = useTranslations("students");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const schoolId = useAuthStore((s) => s.user?.schoolId);
  const user = useAuthStore((s) => s.user);
  const role = primaryRole(user);
  const workspaceHome = role ? getRoleHomePath(role) : "/administration";
  const canManage = userHasCapability(user?.roles, "manageStudents");

  const [student, setStudent] = useState<StudentResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingKind, setPendingKind] = useState<"deactivate" | "reactivate" | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const next = await getStudent(id, schoolId);
      setStudent(next);
    } catch (error) {
      if (isAuthFailure(error)) return;
      setStudent(null);
      if (error instanceof ApiError) notify.error(error.message);
      else notify.error(t("loadError"));
    } finally {
      setLoading(false);
    }
  }, [id, schoolId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function confirmAction() {
    if (!student || !pendingKind) return;
    setActionBusy(true);
    try {
      const next =
        pendingKind === "deactivate"
          ? await deactivateStudent(student.id, schoolId)
          : await reactivateStudent(student.id, schoolId);
      setStudent(next);
      setPendingKind(null);
      notify.success(pendingKind === "deactivate" ? t("deactivated") : t("reactivated"));
    } catch (error) {
      if (isAuthFailure(error)) return;
      if (error instanceof ApiError) notify.error(error.message);
      else notify.error(t("actionError"));
    } finally {
      setActionBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[560px] space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mx-auto size-20 rounded-full" />
        <Skeleton className="h-40 w-full rounded-[var(--radius-md)]" />
      </div>
    );
  }

  if (!student) {
    return (
      <EmptyState
        title={t("detailNotFoundTitle")}
        description={t("detailNotFoundDescription")}
        action={
          <Button type="button" onClick={() => router.push(studentListPath(workspaceHome))}>
            {t("backToList")}
          </Button>
        }
      />
    );
  }

  const email = student.contact.email?.trim() || null;
  const phone = student.contact.phones[0]?.trim() || null;
  const age =
    typeof student.age === "number" && Number.isFinite(student.age)
      ? student.age
      : ageFromDateOfBirth(student.dateOfBirth);

  return (
    <div className="space-y-6 slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="ghost"
          leadingIcon={<ArrowLeft className="size-4 stroke-[1.75]" aria-hidden />}
          onClick={() => router.push(studentListPath(workspaceHome))}
        >
          {t("backToList")}
        </Button>
        {canManage ? (
          student.active ? (
            <Button
              type="button"
              variant="secondary"
              leadingIcon={<PowerOff className="size-4 stroke-[1.75]" aria-hidden />}
              onClick={() => setPendingKind("deactivate")}
            >
              {t("actionDeactivate")}
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              leadingIcon={<Power className="size-4 stroke-[1.75]" aria-hidden />}
              onClick={() => setPendingKind("reactivate")}
            >
              {t("actionReactivate")}
            </Button>
          )
        ) : null}
      </div>

      <section className="mx-auto flex w-full max-w-[560px] flex-col items-center text-center">
        <StudentInitialsAvatar name={student.fullName} active={student.active} size="lg" />
        <div className="mt-4 w-full overflow-hidden rounded-[var(--radius-md)] bg-[var(--ios-card)] shadow-[var(--ios-shadow)]">
          <div className="px-5 pb-3 pt-5">
            <h2 className="text-[var(--text-title2)] font-semibold tracking-[-0.02em] text-[var(--ios-label)]">
              {student.fullName}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
              <p className="truncate text-[var(--text-footnote)] text-[var(--ios-secondary-label)]">
                {student.matricule
                  ? `${t("columns.matricule")} · ${student.matricule}`
                  : t("noMatricule")}
              </p>
              <StaffSexMark
                sex={student.sex}
                label={student.sex ? t(`sexShort.${student.sex}`) : undefined}
                undefinedLabel={t("sexUndefined")}
              />
              <p className="text-[var(--text-footnote)] text-[var(--ios-secondary-label)]">
                {age != null ? t("ageYears", { age }) : t("ageUnknown")}
              </p>
            </div>
            <div className="mt-3 flex justify-center">
              <HubStatusPill
                active={student.active}
                activeLabel={t("statusActive")}
                inactiveLabel={t("inactive")}
              />
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[560px]">
        <GroupedList header={t("detailContactSection")}>
          <GroupedListItem className="block py-0">
            <DetailRow
              icon={<AtSign className="size-4 stroke-[1.75]" aria-hidden />}
              label={t("columns.email")}
              value={email ?? t("noContact")}
            />
          </GroupedListItem>
          <GroupedListItem className="block py-0">
            <DetailRow
              icon={<Phone className="size-4 stroke-[1.75]" aria-hidden />}
              label={t("columns.phone")}
              value={phone ?? t("noContact")}
            />
          </GroupedListItem>
          <GroupedListItem className="block py-0">
            <DetailRow
              icon={<Hash className="size-4 stroke-[1.75]" aria-hidden />}
              label={t("columns.matricule")}
              value={student.matricule || "—"}
            />
          </GroupedListItem>
        </GroupedList>
      </div>

      <ConfirmDialog
        open={Boolean(pendingKind)}
        onOpenChange={(open) => {
          if (!open && !actionBusy) setPendingKind(null);
        }}
        title={
          pendingKind === "deactivate"
            ? t("deactivateConfirmTitle")
            : t("reactivateConfirmTitle")
        }
        description={
          pendingKind === "deactivate"
            ? t("deactivateConfirmDescription", { name: student.fullName })
            : t("reactivateConfirmDescription", { name: student.fullName })
        }
        confirmLabel={
          pendingKind === "deactivate" ? t("actionDeactivate") : t("actionReactivate")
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
