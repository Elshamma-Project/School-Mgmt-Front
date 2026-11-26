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
          <div className="flex w-full flex-col items-center text-center">
            <BrandMark
              variant="platform"
              size="lg"
              alt={tCommon("appName")}
              className="mb-4 lg:mb-3 lg:size-[7.5rem] lg:rounded-2xl lg:bg-white lg:p-2.5 lg:shadow-[0_12px_40px_rgba(0,0,0,0.25)] lg:ring-0"
            />
            <p className="text-[var(--text-footnote)] font-semibold uppercase tracking-[0.12em] text-[var(--ios-secondary-label)] lg:text-[#F5C518]">
              {tCommon("schoolName")}
            </p>
            <h1 className="mt-2 text-[var(--text-title1)] font-bold tracking-[-0.03em] text-[var(--ios-label)] lg:text-white">
              {t("changePasswordTitle")}
            </h1>
            <p className="mt-3 max-w-md text-[var(--text-body)] leading-relaxed text-[var(--ios-secondary-label)] lg:text-white/70">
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
