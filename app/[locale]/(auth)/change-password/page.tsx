import { getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth/auth-shell";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { ChangePasswordGuard } from "@/components/auth/change-password-guard";
import { BrandMark } from "@/components/layout/brand-mark";
import { getTenantConfig } from "@/lib/tenant/config";

export const instant = false;

export default async function ChangePasswordPage() {
  const t = await getTranslations("auth");
  const tCommon = await getTranslations("common");
  const schoolId = getTenantConfig().schoolId;

  return (
    <ChangePasswordGuard>
      <AuthShell
        schoolId={schoolId}
        showProductPitch={false}
        lead={
          <div className="flex w-full flex-col items-center text-center lg:items-start lg:text-left">
            <BrandMark
              variant="platform"
              size="lg"
              alt={tCommon("appName")}
              className="mb-4"
            />
            <p className="text-[var(--text-footnote)] font-semibold uppercase tracking-[0.12em] text-[var(--ios-secondary-label)]">
              {tCommon("schoolName")}
            </p>
            <h1 className="mt-2 text-[var(--text-title1)] font-bold tracking-[-0.03em] text-[var(--ios-label)]">
              {t("changePasswordTitle")}
            </h1>
            <p className="mt-3 max-w-md text-[var(--text-body)] leading-relaxed text-[var(--ios-secondary-label)]">
              {t("changePasswordSubtitle")}
            </p>
          </div>
        }
      >
        <ChangePasswordForm />
      </AuthShell>
    </ChangePasswordGuard>
  );
}
