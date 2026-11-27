import { getTranslations } from "next-intl/server";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { getTenantConfig } from "@/lib/tenant/config";

export const instant = false;

export default async function ForgotPasswordPage() {
  const t = await getTranslations("auth");
  const schoolId = getTenantConfig().schoolId;

  return (
    <>
      <h2 className="mb-2 text-center text-[var(--text-title2)] font-semibold tracking-[-0.02em] text-[var(--ios-label)]">
        {t("forgotPasswordTitle")}
      </h2>
      <p className="mb-5 text-center text-[var(--text-footnote)] leading-relaxed text-[var(--ios-secondary-label)]">
        {t("forgotPasswordSubtitle")}
      </p>
      <ForgotPasswordForm schoolId={schoolId} />
    </>
  );
}
