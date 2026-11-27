"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Eye, EyeOff, KeyRound, Mail } from "lucide-react";
import { LoginLoading } from "@/components/auth/login-loading";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { IconInput } from "@/components/ui/icon-input";
import { Label } from "@/components/ui/label";
import { login as apiLogin } from "@/lib/api/auth";
import { createMockLogin, isComingSoonRole, listMockRoles } from "@/lib/auth/mock-users";
import {
  readRememberedEmail,
  readRememberMe,
  writeRememberedEmail,
  writeRememberMe,
} from "@/lib/auth/remember";
import { resolvePostLoginDestination } from "@/lib/auth/navigation";
import {
  isAbortError,
  prepareForNewSession,
  withTimeoutSignal,
} from "@/lib/auth/session-cache";
import { getTenantConfig } from "@/lib/tenant/config";
import { queuePostLoginFlash } from "@/lib/ui/post-login-flash";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import {
  INPUT_LIMITS,
  validateEmail,
  validationMessage,
} from "@/lib/validation/input";
import { useAuthStore } from "@/stores/auth-store";
import { ApiError } from "@/types/api";
import type { AppRole } from "@/types/auth";
import { primaryRole } from "@/types/auth";

/** Délai minimal loader — évite un flash illisible. */
const LOGIN_MIN_MS = 320;
/** Timeout réseau login (AbortSignal). */
const LOGIN_API_TIMEOUT_MS = 12_000;

type LoginFormProps = {
  /** schoolId lu côté serveur depuis .env (prioritaire). */
  schoolId?: string;
};

export function LoginForm({ schoolId: schoolIdFromServer }: LoginFormProps) {
  const t = useTranslations("auth");
  const tCommon = useTranslations("common");
  const tRoles = useTranslations("roles");
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const tenant = useMemo(
    () => getTenantConfig(schoolIdFromServer),
    [schoolIdFromServer],
  );

  const [demoMode, setDemoMode] = useState(false);
  const [role, setRole] = useState<AppRole>("DIRECTOR");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  /** Se souvenir : e-mail + session durable — jamais le mot de passe en clair. */
  const [rememberMe, setRememberMe] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const cancelTimeoutRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setRememberMe(readRememberMe());
    const remembered = readRememberedEmail();
    if (remembered) setEmail(remembered);
  }, []);

  useEffect(() => {
    submittingRef.current = submitting;
  }, [submitting]);

  // bfcache : une page login figée avec submitting=true réapparaissait à la déconnexion.
  useEffect(() => {
    const resetLoader = () => {
      abortInFlight();
      setSubmitting(false);
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) resetLoader();
    };
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("popstate", resetLoader);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("popstate", resetLoader);
      abortInFlight();
    };
  }, []);

  function abortInFlight() {
    cancelTimeoutRef.current?.();
    cancelTimeoutRef.current = null;
    abortRef.current?.abort();
    abortRef.current = null;
  }

  function applyRememberPreference(emailValue: string) {
    writeRememberMe(rememberMe);
    if (rememberMe) {
      writeRememberedEmail(emailValue);
    } else {
      writeRememberedEmail(null);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    setFormError(null);

    if (demoMode) {
      if (!tenant.enableDemoLogin) {
        setFormError(t("demoDisabled"));
        return;
      }
      submittingRef.current = true;
      setSubmitting(true);
      const started = Date.now();
      try {
        writeRememberMe(rememberMe);
        prepareForNewSession();
        const response = createMockLogin(role);
        setSession({
          accessToken: response.accessToken,
          refreshToken: response.refreshToken,
          sessionId: response.sessionId,
          user: response.user,
          mustChangePassword: response.mustChangePassword,
          isMock: true,
        });
        await waitMin(started);
        queuePostLoginFlash({
          kind: "loginSuccessDemo",
          roleLabel: tRoles(`${role}.label`),
        });
        router.replace(resolvePostLoginDestination(role));
        return;
      } catch {
        setFormError(t("invalidCredentials"));
        submittingRef.current = false;
        setSubmitting(false);
        return;
      }
    }

    const nextErrors: typeof fieldErrors = {};
    const emailResult = validateEmail(email, { required: true });
    if (!emailResult.ok) nextErrors.email = validationMessage(tCommon, emailResult);
    if (!password) nextErrors.password = t("requiredField");
    else if (password.length > INPUT_LIMITS.passwordMax) {
      nextErrors.password = tCommon("validation.tooLong", {
        max: INPUT_LIMITS.passwordMax,
      });
    }
    setFieldErrors(nextErrors);
    if (!emailResult.ok || nextErrors.password) return;

    if (!tenant.schoolId) {
      setFormError(t("schoolIdMissing"));
      return;
    }

    const emailValue = emailResult.value;
    abortInFlight();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal, cancel } = withTimeoutSignal(LOGIN_API_TIMEOUT_MS, controller.signal);
    cancelTimeoutRef.current = cancel;

    submittingRef.current = true;
    setSubmitting(true);
    const started = Date.now();

    try {
      applyRememberPreference(emailValue);
      prepareForNewSession();

      const response = await apiLogin(
        {
          email: emailValue,
          password,
          schoolId: tenant.schoolId,
          deviceLabel:
            typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 120) : undefined,
        },
        { signal, timeoutMs: 0 },
      );

      if (controller.signal.aborted) return;

      setSession({
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
        sessionId: response.sessionId,
        user: response.user,
        mustChangePassword: response.mustChangePassword,
        isMock: false,
      });
      await waitMin(started);
      const homeRole = primaryRole(response.user) ?? response.user.role;
      if (response.mustChangePassword) {
        router.replace("/change-password");
      } else {
        queuePostLoginFlash({ kind: "loginSuccess" });
        router.replace(resolvePostLoginDestination(homeRole));
      }
      return;
    } catch (error) {
      if (controller.signal.aborted || isAbortError(error)) {
        if (!submittingRef.current) return;
      }
      await waitMin(started);
      if (controller.signal.aborted && !submittingRef.current) return;
      setFormError(mapLoginError(error, t));
      submittingRef.current = false;
      setSubmitting(false);
    } finally {
      cancel();
      if (abortRef.current === controller) {
        abortRef.current = null;
        cancelTimeoutRef.current = null;
      }
    }
  }

  const loadingRoleLabel = demoMode
    ? tRoles(`${role}.label`)
    : email.trim() || t("loginPreparingHint");

  return (
    <>
      <LoginLoading open={submitting} roleLabel={loadingRoleLabel} />

      <form onSubmit={handleSubmit} className="flex w-full flex-col gap-5" noValidate>
        {tenant.enableDemoLogin ? (
          <div className="rounded-[var(--radius-md)] bg-[var(--ios-fill)] px-3.5 py-3">
            <Checkbox
              id="demo-mode"
              checked={demoMode}
              disabled={submitting}
              onChange={(event) => setDemoMode(event.target.checked)}
              label={t("demoMode")}
            />
            <p className="mt-1.5 pl-7 text-[var(--text-footnote)] leading-snug text-[var(--ios-secondary-label)]">
              {t("demoModeHint")}
            </p>
          </div>
        ) : null}

        {demoMode && tenant.enableDemoLogin ? (
          <fieldset disabled={submitting}>
            <Label id="role-picker-label">{t("chooseRole")}</Label>
            <div
              role="radiogroup"
              aria-labelledby="role-picker-label"
              className="mt-2 max-h-[320px] overflow-y-auto overflow-hidden rounded-[var(--radius-md)] bg-[var(--ios-fill)]"
            >
              {listMockRoles().map((value, index) => {
                const selected = role === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setRole(value)}
                    className={cn(
                      "pressable flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-3 text-left",
                      index > 0 && "border-t border-[var(--ios-separator)]",
                      selected && "bg-[var(--ios-card)]",
                    )}
                  >
                    <span>
                      <span className="block text-[var(--text-body)] font-medium text-[var(--ios-label)]">
                        {tRoles(`${value}.label`)}
                        {isComingSoonRole(value) ? (
                          <span className="ml-2 text-[var(--text-caption)] font-normal text-[var(--ios-warning)]">
                            · {t("rolePreview")}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block text-[var(--text-footnote)] text-[var(--ios-secondary-label)]">
                        {tRoles(`${value}.hint`)}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors",
                        selected
                          ? "border-[var(--ios-blue)] bg-[var(--ios-blue)] text-white"
                          : "border-[var(--ios-fill-secondary)] bg-transparent text-transparent",
                      )}
                      aria-hidden
                    >
                      <Check className="size-3.5 stroke-[2.5]" />
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        ) : (
          <div className="flex flex-col gap-4">
            <Field id="login-email" label={t("email")} error={fieldErrors.email}>
              <IconInput
                id="login-email"
                type="email"
                icon={<Mail className="size-4 stroke-[1.75]" />}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                invalid={Boolean(fieldErrors.email)}
                autoComplete="username"
                inputMode="email"
                maxLength={INPUT_LIMITS.email}
                disabled={submitting}
              />
            </Field>

            <Field id="login-password" label={t("password")} error={fieldErrors.password}>
              <IconInput
                id="login-password"
                type={showPassword ? "text" : "password"}
                icon={<KeyRound className="size-4 stroke-[1.75]" />}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                invalid={Boolean(fieldErrors.password)}
                autoComplete="current-password"
                maxLength={INPUT_LIMITS.passwordMax}
                disabled={submitting}
                trailing={
                  <button
                    type="button"
                    tabIndex={-1}
                    disabled={submitting}
                    onClick={() => setShowPassword((v) => !v)}
                    className="pressable flex size-8 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] text-[var(--ios-secondary-label)] hover:bg-[var(--ios-fill-secondary)] hover:text-[var(--ios-label)] focus-visible:shadow-[var(--focus-ring)] disabled:cursor-not-allowed"
                    aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                  >
                    {showPassword ? (
                      <EyeOff className="size-4 stroke-[1.75]" aria-hidden />
                    ) : (
                      <Eye className="size-4 stroke-[1.75]" aria-hidden />
                    )}
                  </button>
                }
              />
            </Field>

            <div className="flex justify-end -mt-1">
              <Link
                href="/forgot-password"
                className="pressable rounded-[var(--radius-xs)] text-[var(--text-footnote)] font-medium text-[var(--ios-blue)] underline underline-offset-2 transition-[color,background-color,filter] duration-[var(--duration-fast)] hover:brightness-110 active:bg-[color-mix(in_srgb,var(--ios-blue)_14%,transparent)] active:text-[var(--ios-blue-pressed)] active:brightness-125"
                tabIndex={submitting ? -1 : 0}
              >
                {t("forgotPasswordLink")}
              </Link>
            </div>

            <div className="rounded-[var(--radius-md)] bg-[var(--ios-fill)] px-3.5 py-3">
              <Checkbox
                id="remember-me"
                checked={rememberMe}
                disabled={submitting}
                onChange={(event) => setRememberMe(event.target.checked)}
                label={t("rememberMe")}
              />
              <p
                className={
                  rememberMe
                    ? "mt-1.5 pl-7 text-[var(--text-footnote)] leading-snug text-[var(--ios-secondary-label)]"
                    : "mt-1.5 truncate pl-7 text-[var(--text-footnote)] leading-snug text-[var(--ios-secondary-label)]"
                }
                title={rememberMe ? undefined : t("rememberMeHint")}
              >
                {t("rememberMeHint")}
              </p>
            </div>
          </div>
        )}

        {formError ? <Alert tone="danger" title={formError} /> : null}

        <Button type="submit" size="lg" className="w-full" disabled={submitting} loading={submitting}>
          {submitting ? t("submitting") : t("submit")}
        </Button>
      </form>
    </>
  );
}

function waitMin(started: number) {
  const elapsed = Date.now() - started;
  if (elapsed >= LOGIN_MIN_MS) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, LOGIN_MIN_MS - elapsed));
}

function mapLoginError(
  error: unknown,
  t: (
    key:
      | "networkError"
      | "accountLocked"
      | "invalidCredentials"
      | "timeoutError"
      | "serverError"
      | "rateLimited",
  ) => string,
): string {
  if (error instanceof ApiError) {
    const msg = (error.message || "").toLowerCase();
    if (error.status === 0) {
      if (msg === "timeout" || msg === "aborted") return t("timeoutError");
      return t("networkError");
    }
    if (error.status === 429) return t("rateLimited");
    if (error.status >= 500) return t("serverError");
    if (error.status === 401 || error.status === 403) {
      const detail = `${error.message} ${error.code ?? ""}`.toLowerCase();
      if (detail.includes("locked") || detail.includes("lock")) {
        return t("accountLocked");
      }
      return t("invalidCredentials");
    }
    if (error.status === 400) return t("invalidCredentials");
    return error.message || t("invalidCredentials");
  }
  if (isAbortError(error)) return t("timeoutError");
  return t("networkError");
}
