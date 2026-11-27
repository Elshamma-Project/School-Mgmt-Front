"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AtSign,
  BookOpen,
  Clock3,
  Hash,
  IdCard,
  KeyRound,
  Mail,
  Pencil,
  Phone,
  Power,
  PowerOff,
  School,
  Shield,
  User,
  UserRound,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { StaffMemberAvatar } from "@/components/staff/staff-member-avatar";
import { StaffSexMark } from "@/components/staff/staff-sex-mark";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailRow } from "@/components/ui/detail-row";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { GroupedList, GroupedListItem } from "@/components/ui/grouped-list";
import { IconInput } from "@/components/ui/icon-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import {
  listTeacherAssignments,
  localizedLabel,
  type TeacherAssignmentResponse,
} from "@/lib/api/academic";
import {
  createStaffLoginAccess,
  deactivateStaff,
  getStaff,
  reactivateStaff,
  updateStaff,
  type StaffResponse,
} from "@/lib/api/staff";
import { getRoleHomePath } from "@/lib/auth/workspaces";
import { formatInstant } from "@/lib/datetime/format";
import { staffListPath, type StaffTypeSlug } from "@/lib/staff/routes";
import { notify } from "@/lib/ui/notify";
import {
  INPUT_LIMITS,
  validateEmail,
  validatePersonName,
  validatePhone,
  validateStaffNumber,
  validationMessage,
} from "@/lib/validation/input";
import { useAuthStore } from "@/stores/auth-store";
import { usePageHeadingStore } from "@/stores/page-heading-store";
import { ApiError, isAuthFailure } from "@/types/api";
import { primaryRole } from "@/types/auth";

type EditFieldErrors = {
  lastName?: string;
  firstName?: string;
  email?: string;
  phone?: string;
  staffNumber?: string;
  sex?: string;
};

type StaffSex = NonNullable<StaffResponse["sex"]>;

type StaffDetailViewProps = {
  type: StaffTypeSlug;
  id: string;
};

export function StaffDetailView({ type, id }: StaffDetailViewProps) {
  const t = useTranslations("staff");
  const tNav = useTranslations("nav");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const schoolId = useAuthStore((s) => s.user?.schoolId);
  const role = primaryRole(useAuthStore((s) => s.user));
  const workspaceHome = role ? getRoleHomePath(role) : "/administration";
  const setCrumbs = usePageHeadingStore((s) => s.setCrumbs);
  const setBackHref = usePageHeadingStore((s) => s.setBackHref);
  const clearOverride = usePageHeadingStore((s) => s.clearOverride);

  const [member, setMember] = useState<StaffResponse | null>(null);
  const [assignments, setAssignments] = useState<TeacherAssignmentResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [assignmentsLoading, setAssignmentsLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [pendingKind, setPendingKind] = useState<"deactivate" | "reactivate" | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editLastName, setEditLastName] = useState("");
  const [editFirstName, setEditFirstName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editStaffNumber, setEditStaffNumber] = useState("");
  const [editSex, setEditSex] = useState<StaffSex | "">("");
  const [editError, setEditError] = useState<string | null>(null);
  const [editFieldErrors, setEditFieldErrors] = useState<EditFieldErrors>({});
  const [saving, setSaving] = useState(false);

  const [loginAccessOpen, setLoginAccessOpen] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginEmailError, setLoginEmailError] = useState<string | null>(null);
  const [loginAccessBusy, setLoginAccessBusy] = useState(false);

  const listHref = staffListPath(workspaceHome);
  const typeListHref = staffListPath(workspaceHome, type);

  const applyCrumbs = useCallback(
    (fullName?: string | null) => {
      setCrumbs([
        { label: tNav("staff"), href: listHref },
        { label: t(`tabs.${type}`), href: typeListHref },
        ...(fullName?.trim() ? [{ label: fullName.trim() }] : []),
      ]);
    },
    [listHref, setCrumbs, t, tNav, type, typeListHref],
  );

  const startEditing = useCallback((data: StaffResponse) => {
    setEditLastName(data.lastName);
    setEditFirstName(data.firstName);
    setEditEmail(data.contact.email ?? "");
    setEditPhone(data.contact.phones[0] ?? "");
    setEditStaffNumber(data.staffNumber ?? "");
    setEditSex(data.sex ?? "");
    setEditError(null);
    setEditFieldErrors({});
    setEditing(true);
  }, []);

  const cancelEditing = useCallback(() => {
    setEditing(false);
    setEditError(null);
    setEditFieldErrors({});
  }, []);

  const loadAssignments = useCallback(
    async (staffId: string) => {
      setAssignmentsLoading(true);
      try {
        const rows = await listTeacherAssignments(staffId, { schoolId });
        setAssignments(rows);
      } catch (error) {
        if (!isAuthFailure(error)) {
          console.warn("[staff] assignments load failed", error);
        }
        setAssignments([]);
      } finally {
        setAssignmentsLoading(false);
      }
    },
    [schoolId],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    setBackHref(typeListHref);
    applyCrumbs();
    try {
      const data = await getStaff(id, schoolId);
      setMember(data);
      applyCrumbs(data.fullName);
      void loadAssignments(data.id);
    } catch (error) {
      if (isAuthFailure(error)) return;
      setMember(null);
      setNotFound(true);
      applyCrumbs();
      if (error instanceof ApiError && error.status !== 404) {
        notify.error(error.message);
      } else if (!(error instanceof ApiError)) {
        notify.error(t("loadError"));
      }
    } finally {
      setLoading(false);
    }
  }, [applyCrumbs, id, loadAssignments, schoolId, setBackHref, t, typeListHref]);

  useEffect(() => {
    void load();
    return () => clearOverride();
  }, [clearOverride, load]);

  async function confirmAction() {
    if (!member || !pendingKind) return;
    setActionBusy(true);
    try {
      const updated =
        pendingKind === "deactivate"
          ? await deactivateStaff(member.id, schoolId)
          : await reactivateStaff(member.id, schoolId);
      setMember(updated);
      applyCrumbs(updated.fullName);
      notify.success(pendingKind === "deactivate" ? t("deactivated") : t("reactivated"));
      setPendingKind(null);
    } catch (error) {
      if (isAuthFailure(error)) return;
      if (error instanceof ApiError) notify.error(error.message);
      else notify.error(t("actionError"));
    } finally {
      setActionBusy(false);
    }
  }

  const openLoginAccess = useCallback((data: StaffResponse) => {
    setLoginEmail(data.contact.email?.trim() || data.loginUsername?.trim() || "");
    setLoginEmailError(null);
    setLoginAccessOpen(true);
  }, []);

  async function submitLoginAccess() {
    if (!member || loginAccessBusy) return;
    const mail = validateEmail(loginEmail, { required: true });
    if (!mail.ok) {
      setLoginEmailError(
        mail.issue === "required"
          ? t("emailRequiredForLogin")
          : validationMessage(tCommon, mail),
      );
      return;
    }
    setLoginEmailError(null);
    setLoginAccessBusy(true);
    try {
      const updated = await createStaffLoginAccess(member.id, mail.value, schoolId);
      setMember(updated);
      applyCrumbs(updated.fullName);
      setLoginAccessOpen(false);
      if (updated.temporaryPassword && updated.loginUsername) {
        notify.success(t("loginAccessCreated"), {
          description: t("temporaryPasswordHint", {
            email: updated.loginUsername,
            password: updated.temporaryPassword,
          }),
          duration: 12_000,
        });
      } else {
        notify.success(t("loginAccessCreated"));
      }
    } catch (error) {
      if (isAuthFailure(error)) return;
      if (error instanceof ApiError) {
        setLoginEmailError(error.message);
        notify.error(error.message);
      } else {
        notify.error(t("loginAccessError"));
      }
    } finally {
      setLoginAccessBusy(false);
    }
  }

  async function onSaveEdit(event: FormEvent) {
    event.preventDefault();
    if (!member || saving) return;

    const last = validatePersonName(editLastName, { required: true });
    const first = validatePersonName(editFirstName, { required: false });
    const mail = validateEmail(editEmail, { required: false });
    const tel = validatePhone(editPhone, { required: false });
    const number = validateStaffNumber(editStaffNumber);

    const nextErrors: EditFieldErrors = {};
    if (!last.ok) nextErrors.lastName = validationMessage(tCommon, last);
    if (!first.ok) nextErrors.firstName = validationMessage(tCommon, first);
    if (!mail.ok) nextErrors.email = validationMessage(tCommon, mail);
    if (!tel.ok) nextErrors.phone = validationMessage(tCommon, tel);
    if (!number.ok) nextErrors.staffNumber = validationMessage(tCommon, number);
    if (!editSex) nextErrors.sex = t("sexRequired");
    setEditFieldErrors(nextErrors);
    setEditError(null);
    if (!last.ok || !first.ok || !mail.ok || !tel.ok || !number.ok || !editSex) return;

    setSaving(true);
    try {
      const updated = await updateStaff(
        member.id,
        {
          lastName: last.value,
          firstName: first.value,
          staffNumber: number.value || null,
          civility: member.civility,
          sex: editSex,
          contact: {
            email: mail.value || null,
            phones: tel.value ? [tel.value] : [],
            address: member.contact.address,
            city: member.contact.city,
          },
          functions: member.functions,
          employmentStatus: member.employmentStatus,
          teachableSubjectIds: member.teachableSubjectIds,
          hireDate: member.hireDate,
        },
        schoolId,
      );
      setMember(updated);
      applyCrumbs(updated.fullName);
      setEditing(false);
      notify.success(t("updated"));
    } catch (error) {
      if (isAuthFailure(error)) return;
      if (error instanceof ApiError) setEditError(error.message);
      else setEditError(t("updateError"));
    } finally {
      setSaving(false);
    }
  }

  const subjectsTaught = useMemo(() => {
    const map = new Map<string, { code: string; name: string }>();
    for (const row of assignments) {
      if (!map.has(row.subjectId)) {
        map.set(row.subjectId, {
          code: row.subjectCode,
          name: localizedLabel(row.subjectName, locale),
        });
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, locale));
  }, [assignments, locale]);

  const classesTaught = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of assignments) {
      if (!map.has(row.classId)) map.set(row.classId, row.className);
    }
    return [...map.entries()]
      .map(([classId, className]) => ({ classId, className }))
      .sort((a, b) => a.className.localeCompare(b.className, locale));
  }, [assignments, locale]);

  if (loading) {
    return (
      <div className="space-y-6 slide-up">
        <div className="mx-auto flex w-full max-w-[560px] flex-col items-center">
          <Skeleton className="size-20 rounded-full" />
          <Skeleton className="mt-4 h-28 w-full rounded-[var(--radius-md)]" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-48 w-full rounded-[var(--radius-md)]" />
          <Skeleton className="h-48 w-full rounded-[var(--radius-md)]" />
        </div>
      </div>
    );
  }

  if (notFound || !member) {
    return (
      <div className="space-y-4 slide-up">
        <EmptyState
          title={t("detailNotFoundTitle")}
          description={t("detailNotFoundDescription")}
          icon={<UserRound className="size-9 stroke-[1.5]" aria-hidden />}
        />
      </div>
    );
  }

  const canManage = member.canManage !== false;
  const lastLogin = formatInstant(member.lastLoginAt, locale) ?? t("neverLoggedIn");
  const email = member.contact.email?.trim() || null;
  const phone = member.contact.phones[0]?.trim() || null;

  return (
    <div className="space-y-6 slide-up">
      {/* En-tête style profil */}
      <section className="mx-auto flex w-full max-w-[560px] flex-col items-center text-center">
        <StaffMemberAvatar
          staffId={member.id}
          name={member.fullName}
          active={member.active}
          hasAvatar={Boolean(member.hasAvatar)}
          schoolId={member.schoolId}
          size="lg"
          className={
            member.active
              ? "ring-[color-mix(in_srgb,var(--ios-blue)_18%,transparent)]"
              : undefined
          }
        />
        <div className="mt-4 w-full overflow-hidden rounded-[var(--radius-md)] bg-[var(--ios-card)] shadow-[var(--ios-shadow)]">
          <div className="px-5 pb-3 pt-5">
            <h2 className="text-[var(--text-title2)] font-semibold tracking-[-0.02em] text-[var(--ios-label)]">
              {member.fullName}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
              <p className="truncate text-[var(--text-footnote)] text-[var(--ios-secondary-label)]">
                {member.staffNumber
                  ? `${t("columns.number")} · ${member.staffNumber}`
                  : t("noStaffNumber")}
              </p>
              <StaffSexMark
                sex={member.sex}
                label={member.sex ? t(`sexShort.${member.sex}`) : undefined}
                undefinedLabel={t("sexUndefined")}
              />
            </div>
          </div>
          <div className="mx-5 border-t border-[var(--ios-separator)]" />
          <div className="flex flex-wrap items-center justify-center gap-2 px-5 py-3.5">
            <Badge tone={member.active ? "success" : "neutral"} className="gap-1.5 pl-1.5">
              <span className="size-1.5 shrink-0 rounded-full bg-current opacity-90" aria-hidden />
              {member.active ? t("statusActive") : t("inactive")}
            </Badge>
            <Badge tone="blue" className="gap-1.5 pl-1.5">
              <Shield className="size-3 stroke-[2]" aria-hidden />
              {t(`tabs.${type}`)}
            </Badge>
            {member.functions.map((fn) => (
              <Badge key={fn} tone={fn === "TEACHER" ? "blue" : "neutral"}>
                {t.has(`functions.${fn}`) ? t(`functions.${fn}`) : fn}
              </Badge>
            ))}
          </div>
        </div>

        {canManage && !editing ? (
          <div className="mt-3 flex w-full flex-wrap justify-center gap-2">
            {!member.hasLoginAccount ? (
              <Button
                type="button"
                size="sm"
                leadingIcon={<KeyRound className="size-3.5 stroke-[1.75]" aria-hidden />}
                onClick={() => openLoginAccess(member)}
              >
                {t("actionCreateLoginAccess")}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leadingIcon={<Pencil className="size-3.5 stroke-[1.75]" aria-hidden />}
              onClick={() => startEditing(member)}
            >
              {t("actionEditInfo")}
            </Button>
            {member.active ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                leadingIcon={<PowerOff className="size-3.5 stroke-[1.75]" aria-hidden />}
                onClick={() => setPendingKind("deactivate")}
              >
                {t("actionDeactivate")}
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                leadingIcon={<Power className="size-3.5 stroke-[1.75]" aria-hidden />}
                onClick={() => setPendingKind("reactivate")}
              >
                {t("actionReactivate")}
              </Button>
            )}
          </div>
        ) : null}
      </section>

      {editing ? (
        <form
          onSubmit={(e) => void onSaveEdit(e)}
          className="mx-auto w-full max-w-[560px] rounded-[var(--radius-xl)] bg-[var(--ios-card)] p-6 shadow-[var(--ios-shadow)]"
          noValidate
        >
          <h3 className="mb-5 text-[var(--text-title2)] font-semibold tracking-[-0.02em] text-[var(--ios-label)]">
            {t("editTitle")}
          </h3>
          <div className="flex flex-col gap-4">
            <Field
              id="staff-edit-last-name"
              label={t("lastName")}
              error={editFieldErrors.lastName}
            >
              <IconInput
                id="staff-edit-last-name"
                icon={<User className="size-4 stroke-[1.75]" />}
                value={editLastName}
                onChange={(e) => {
                  setEditLastName(e.target.value);
                  setEditFieldErrors((prev) => ({ ...prev, lastName: undefined }));
                  if (editError) setEditError(null);
                }}
                autoComplete="family-name"
                maxLength={INPUT_LIMITS.personName}
                invalid={Boolean(editFieldErrors.lastName)}
                disabled={saving}
                autoFocus
              />
            </Field>
            <Field
              id="staff-edit-first-name"
              label={t("firstName")}
              error={editFieldErrors.firstName}
            >
              <IconInput
                id="staff-edit-first-name"
                icon={<User className="size-4 stroke-[1.75]" />}
                value={editFirstName}
                onChange={(e) => {
                  setEditFirstName(e.target.value);
                  setEditFieldErrors((prev) => ({ ...prev, firstName: undefined }));
                }}
                autoComplete="given-name"
                maxLength={INPUT_LIMITS.personName}
                invalid={Boolean(editFieldErrors.firstName)}
                disabled={saving}
              />
            </Field>
            <Field id="staff-edit-email" label={t("email")} error={editFieldErrors.email}>
              <IconInput
                id="staff-edit-email"
                type="email"
                icon={<Mail className="size-4 stroke-[1.75]" />}
                value={editEmail}
                onChange={(e) => {
                  setEditEmail(e.target.value);
                  setEditFieldErrors((prev) => ({ ...prev, email: undefined }));
                }}
                autoComplete="email"
                inputMode="email"
                maxLength={INPUT_LIMITS.email}
                invalid={Boolean(editFieldErrors.email)}
                disabled={saving}
              />
            </Field>
            <Field id="staff-edit-phone" label={t("phone")} error={editFieldErrors.phone}>
              <IconInput
                id="staff-edit-phone"
                type="tel"
                icon={<Phone className="size-4 stroke-[1.75]" />}
                value={editPhone}
                onChange={(e) => {
                  setEditPhone(e.target.value);
                  setEditFieldErrors((prev) => ({ ...prev, phone: undefined }));
                }}
                autoComplete="tel"
                maxLength={INPUT_LIMITS.phone}
                invalid={Boolean(editFieldErrors.phone)}
                disabled={saving}
              />
            </Field>
            <Field
              id="staff-edit-number"
              label={t("columns.number")}
              error={editFieldErrors.staffNumber}
            >
              <IconInput
                id="staff-edit-number"
                icon={<Hash className="size-4 stroke-[1.75]" />}
                value={editStaffNumber}
                onChange={(e) => {
                  setEditStaffNumber(e.target.value);
                  setEditFieldErrors((prev) => ({ ...prev, staffNumber: undefined }));
                }}
                maxLength={INPUT_LIMITS.staffNumber}
                invalid={Boolean(editFieldErrors.staffNumber)}
                disabled={saving}
              />
            </Field>
            <Field
              id="staff-edit-sex"
              label={t("columns.sex")}
              error={editFieldErrors.sex}
              hint={editSex ? undefined : t("sexHint")}
            >
              <div className="flex flex-wrap items-center gap-3">
                <SegmentedControl
                  value={editSex}
                  onChange={(value) => {
                    setEditSex(value as StaffSex);
                    setEditFieldErrors((prev) => ({ ...prev, sex: undefined }));
                  }}
                  ariaLabel={t("columns.sex")}
                  className="w-full max-w-[280px]"
                  options={[
                    { value: "MALE", label: t("sex.MALE") },
                    { value: "FEMALE", label: t("sex.FEMALE") },
                  ]}
                />
                <StaffSexMark
                  sex={editSex || null}
                  label={editSex ? t(`sexShort.${editSex}`) : undefined}
                  undefinedLabel={t("sexUndefined")}
                />
              </div>
            </Field>
          </div>

          {editError ? (
            <div className="mt-4">
              <Alert tone="danger" title={editError} />
            </div>
          ) : null}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghostDestructive"
              disabled={saving}
              onClick={cancelEditing}
            >
              {tCommon("cancel")}
            </Button>
            <Button type="submit" loading={saving} disabled={saving}>
              {tCommon("save")}
            </Button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
          <GroupedList className="h-full min-h-0" header={t("detailContactSection")}>
            <GroupedListItem>
              <DetailRow
                label={t("email")}
                value={email ?? "—"}
                icon={<AtSign className="size-4 stroke-[1.75]" />}
                stacked
              />
            </GroupedListItem>
            <GroupedListItem>
              <DetailRow
                label={t("phone")}
                value={phone ?? "—"}
                icon={<Phone className="size-4 stroke-[1.75]" />}
              />
            </GroupedListItem>
            <GroupedListItem>
              <DetailRow
                label={t("columns.lastLogin")}
                value={lastLogin}
                icon={<Clock3 className="size-4 stroke-[1.75]" />}
                stacked
              />
            </GroupedListItem>
            <GroupedListItem>
              <DetailRow
                label={t("columns.number")}
                value={member.staffNumber || "—"}
                icon={<Hash className="size-4 stroke-[1.75]" />}
              />
            </GroupedListItem>
          </GroupedList>

          <div className="flex h-full w-full flex-col gap-6">
            <GroupedList header={t("columns.functions")}>
              {member.functions.map((fn) => (
                <GroupedListItem key={fn}>
                  <DetailRow
                    label={t.has(`functions.${fn}`) ? t(`functions.${fn}`) : fn}
                    value={fn}
                    icon={<IdCard className="size-4 stroke-[1.75]" />}
                  />
                </GroupedListItem>
              ))}
            </GroupedList>

            <GroupedList header={t("detailSubjectsSection")}>
              {assignmentsLoading ? (
                <GroupedListItem className="block py-3">
                  <div className="space-y-2">
                    <Skeleton className="h-3 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </GroupedListItem>
              ) : subjectsTaught.length === 0 ? (
                <GroupedListItem className="block py-3">
                  <p className="text-[var(--text-subhead)] text-[var(--ios-secondary-label)]">
                    {t("detailSubjectsEmpty")}
                  </p>
                </GroupedListItem>
              ) : (
                subjectsTaught.map((subject) => (
                  <GroupedListItem key={subject.code}>
                    <DetailRow
                      label={subject.name}
                      value={subject.code}
                      icon={<BookOpen className="size-4 stroke-[1.75]" />}
                    />
                  </GroupedListItem>
                ))
              )}
            </GroupedList>

            <GroupedList header={t("detailClassesSection")}>
              {assignmentsLoading ? (
                <GroupedListItem className="block py-3">
                  <div className="space-y-2">
                    <Skeleton className="h-3 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </GroupedListItem>
              ) : classesTaught.length === 0 ? (
                <GroupedListItem className="block py-3">
                  <p className="text-[var(--text-subhead)] text-[var(--ios-secondary-label)]">
                    {t("detailClassesEmpty")}
                  </p>
                </GroupedListItem>
              ) : (
                classesTaught.map((clazz) => {
                  const classSubjects = assignments.filter((a) => a.classId === clazz.classId);
                  return (
                    <GroupedListItem key={clazz.classId} className="block py-3">
                      <div className="flex w-full gap-3">
                        <span className="mt-0.5 inline-flex shrink-0 text-[var(--ios-secondary-label)]">
                          <School className="size-4 stroke-[1.75]" aria-hidden />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[var(--text-body)] font-medium text-[var(--ios-label)]">
                            {clazz.className}
                          </p>
                          <p className="mt-0.5 text-[var(--text-footnote)] text-[var(--ios-secondary-label)]">
                            {classSubjects
                              .map((a) => localizedLabel(a.subjectName, locale))
                              .join(" · ")}
                          </p>
                        </div>
                      </div>
                    </GroupedListItem>
                  );
                })
              )}
            </GroupedList>
          </div>
        </div>
      )}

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
            ? t("deactivateConfirmDescription", { name: member.fullName })
            : t("reactivateConfirmDescription", { name: member.fullName })
        }
        confirmLabel={
          pendingKind === "deactivate" ? t("actionDeactivate") : t("actionReactivate")
        }
        cancelLabel={tCommon("cancel")}
        tone={pendingKind === "deactivate" ? "destructive" : "default"}
        onConfirm={() => void confirmAction()}
      />

      <Dialog
        open={loginAccessOpen}
        onOpenChange={(open) => {
          if (!open && !loginAccessBusy) {
            setLoginAccessOpen(false);
            setLoginEmailError(null);
          }
        }}
        title={t("loginAccessTitle")}
        description={t("loginAccessDescription", { name: member.fullName })}
        icon={<KeyRound className="size-5 stroke-[1.75]" aria-hidden />}
        size="md"
        align="start"
        actions={[
          {
            label: tCommon("cancel"),
            variant: "cancel",
            onClick: () => {
              if (!loginAccessBusy) setLoginAccessOpen(false);
            },
          },
          {
            label: loginAccessBusy ? t("loginAccessSubmitting") : t("loginAccessSubmit"),
            onClick: () => {
              if (!loginAccessBusy) void submitLoginAccess();
            },
            autoFocus: true,
          },
        ]}
      >
        <Field
          label={t("emailRequiredLabel")}
          htmlFor="staff-login-access-email"
          required
          error={loginEmailError ?? undefined}
        >
          <IconInput
            id="staff-login-access-email"
            type="email"
            autoComplete="email"
            icon={<Mail className="size-4" aria-hidden />}
            value={loginEmail}
            maxLength={INPUT_LIMITS.email}
            disabled={loginAccessBusy}
            onChange={(e) => {
              setLoginEmail(e.target.value);
              if (loginEmailError) setLoginEmailError(null);
            }}
            placeholder="prenom.nom@exemple.cm"
          />
        </Field>
        <p className="mt-3 text-[13px] leading-[1.45] text-[color-mix(in_srgb,var(--ios-label)_72%,transparent)] sm:text-[14px]">
          {t("loginAccessHint")}
        </p>
      </Dialog>
    </div>
  );
}
