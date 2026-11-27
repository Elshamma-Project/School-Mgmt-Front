import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { LoginForm } from "@/components/auth/login-form";
import { SessionRestorer } from "@/components/auth/session-restorer";
import { getTenantConfig } from "@/lib/tenant/config";

/** Traductions next-intl = runtime locale → hors shell Instant pour l’instant. */
export const instant = false;

export default async function LoginPage() {
  const t = await getTranslations("auth");
  const schoolId = getTenantConfig().schoolId;

  return (
    <>
      <Suspense fallback={null}>
        <SessionRestorer />
      </Suspense>
      <h2 className="mb-5 text-center text-[var(--text-title2)] font-semibold tracking-[-0.02em] text-[var(--ios-label)]">
        {t("loginTitle")}
      </h2>
      <LoginForm schoolId={schoolId} />
    </>
  );
}
