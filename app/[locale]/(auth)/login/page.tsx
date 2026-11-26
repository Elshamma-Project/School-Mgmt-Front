import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { SessionRestorer } from "@/components/auth/session-restorer";
import { getTenantConfig } from "@/lib/tenant/config";

/** Traductions next-intl = runtime locale → hors shell Instant pour l’instant. */
export const instant = false;

export default async function LoginPage() {
  const t = await getTranslations("auth");
  // Lu côté serveur via refs statiques NEXT_PUBLIC_* (.env), passé au formulaire client.
  const schoolId = getTenantConfig().schoolId;

  return (
    <>
      <Suspense fallback={null}>
        <SessionRestorer />
      </Suspense>
      <AuthShell schoolId={schoolId}>
        <h2 className="mb-5 text-[var(--text-title2)] font-semibold tracking-[-0.02em] text-[var(--ios-label)]">
          {t("loginTitle")}
        </h2>
        <LoginForm schoolId={schoolId} />
      </AuthShell>
    </>
  );
}
