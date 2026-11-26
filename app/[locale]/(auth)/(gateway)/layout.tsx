import type { ReactNode } from "react";
import { AuthFormSlot } from "@/components/auth/auth-form-slot";
import { AuthShell } from "@/components/auth/auth-shell";
import { getTenantConfig } from "@/lib/tenant/config";

/** Shell partagé : héros + footer restent montés entre login et forgot-password. */
export default function AuthGatewayLayout({
  children,
}: {
  children: ReactNode;
}) {
  const schoolId = getTenantConfig().schoolId;

  return (
    <AuthShell schoolId={schoolId}>
      <AuthFormSlot>{children}</AuthFormSlot>
    </AuthShell>
  );
}
