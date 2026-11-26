"use client";

import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { BrandMark } from "@/components/layout/brand-mark";
import { EngagingLoadingCopy } from "@/components/ui/engaging-loading-copy";
import { Spinner } from "@/components/ui/spinner";

type LoginLoadingProps = {
  open: boolean;
  roleLabel?: string;
};

/** Overlay plein écran pendant la connexion (démo / futur API). */
export function LoginLoading({ open, roleLabel }: LoginLoadingProps) {
  const t = useTranslations("auth");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  // Si la page est restaurée depuis le bfcache pendant un loader, ne pas rester bloqué.
  useEffect(() => {
    if (!open) return;
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        document.body.style.overflow = "";
      }
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [open]);

  if (!open || !mounted) return null;

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-[color-mix(in_srgb,var(--ios-bg)_92%,transparent)] px-6 backdrop-blur-xl fade-in"
    >
      <div className="flex w-full max-w-[300px] flex-col items-center text-center">
        <div className="relative">
          <BrandMark variant="platform" size="xl" alt="Bee SM" />
          <span className="absolute -inset-4 rounded-full border border-[var(--ios-blue)]/25 animate-[bee-sm-spin_1.4s_linear_infinite]" />
        </div>

        <Spinner size="lg" tone="blue" className="mt-8" label={t("submitting")} />

        <EngagingLoadingCopy
          className="mt-5 flex flex-col items-center"
          active={open}
          title={t("loginPreparing")}
          initialHint={
            roleLabel ? t("loginPreparingRole", { role: roleLabel }) : t("loginPreparingHint")
          }
        />
      </div>
    </div>,
    document.body,
  );
}
