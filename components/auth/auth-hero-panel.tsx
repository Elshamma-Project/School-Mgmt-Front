"use client";

import type { ReactNode } from "react";
import {
  Activity,
  CalendarDays,
  GraduationCap,
  Languages,
  ShieldCheck,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { LoginBrand } from "@/components/auth/login-brand";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { cn } from "@/lib/utils/cn";

type AuthHeroPanelProps = {
  schoolId: string;
  lead?: ReactNode;
  showProductPitch?: boolean;
};

const FEATURES = [
  {
    shortKey: "productPitchPoint1Short" as const,
    detailKey: "productPitchPoint1" as const,
    Icon: GraduationCap,
    highlight: false,
  },
  {
    shortKey: "productPitchPoint2Short" as const,
    detailKey: "productPitchPoint2" as const,
    Icon: CalendarDays,
    highlight: false,
  },
  {
    shortKey: "productPitchPoint3Short" as const,
    detailKey: "productPitchPoint3" as const,
    Icon: Languages,
    highlight: false,
  },
  {
    shortKey: "productPitchPoint4Short" as const,
    detailKey: "productPitchPoint4" as const,
    Icon: Activity,
    highlight: true,
  },
];

/** Marque auth : simple sur mobile ; panneau navy animé sur desktop. */
export function AuthHeroPanel({
  schoolId,
  lead,
  showProductPitch = true,
}: AuthHeroPanelProps) {
  const t = useTranslations("auth");
  const reduceMotion = useReducedMotion();

  const ease = [0.22, 1, 0.36, 1] as const;
  const container = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: reduceMotion ? 0 : 0.06,
        delayChildren: reduceMotion ? 0 : 0.08,
      },
    },
  };
  const item = {
    hidden: { opacity: reduceMotion ? 1 : 0, y: reduceMotion ? 0 : 10 },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: reduceMotion ? 0 : 0.35, ease },
    },
  };

  return (
    <>
      {/* Mobile — marque seule, comme avant */}
      <div className="w-full max-w-[380px] lg:hidden">
        {lead ?? <LoginBrand schoolId={schoolId} />}
      </div>

      {/* Desktop — héros navy, compact pour tenir sans scroll */}
      <div className="relative hidden min-h-0 w-1/2 overflow-hidden lg:flex lg:flex-col lg:items-center lg:justify-center lg:bg-[#0A1E44] lg:px-8 lg:py-6">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <motion.div
            className="absolute -top-24 -left-16 size-[240px] rounded-full bg-[#F5C518]/15 blur-3xl"
            animate={
              reduceMotion
                ? undefined
                : { x: [0, 14, 0], y: [0, 10, 0], scale: [1, 1.06, 1] }
            }
            transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute -right-20 bottom-6 size-[260px] rounded-full bg-[#1B4F9C]/40 blur-3xl"
            animate={
              reduceMotion
                ? undefined
                : { x: [0, -12, 0], y: [0, -14, 0], scale: [1, 1.08, 1] }
            }
            transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(245,197,24,0.12),transparent_55%)]" />
        </div>

        <motion.div
          className="relative z-[1] flex w-full max-w-[380px] flex-col items-center text-center"
          variants={container}
          initial="hidden"
          animate="show"
        >
          <motion.div variants={item} className="w-full">
            {lead ?? <LoginBrand schoolId={schoolId} embedded onDarkDesktop />}
          </motion.div>

          {showProductPitch ? (
            <div className="mt-4 w-full">
              <motion.p
                variants={item}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#F5C518]/35 bg-[#F5C518]/12 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#F5C518]"
              >
                <ShieldCheck className="size-3 stroke-[2]" aria-hidden />
                {t("productSecureBadge")}
              </motion.p>

              <motion.p
                variants={item}
                className="mt-3 text-[1.25rem] font-bold tracking-[-0.03em] text-white xl:text-[1.4rem]"
              >
                {t("productPitchTitle")}
              </motion.p>
              <motion.p
                variants={item}
                className="mt-2 text-[13px] leading-relaxed text-white/75"
              >
                {t("productPitchBody")}
              </motion.p>

              <motion.ul
                variants={item}
                className="mt-4 grid grid-cols-2 gap-2 text-left"
              >
                {FEATURES.map(({ shortKey, detailKey, Icon, highlight }) => (
                  <li
                    key={shortKey}
                    title={t(detailKey)}
                    className={cn(
                      "relative flex min-h-[88px] flex-col justify-between rounded-xl border p-3",
                      highlight
                        ? "border-[#F5C518]/45 bg-[#F5C518]/15 shadow-[0_0_0_1px_rgba(245,197,24,0.12)]"
                        : "border-white/10 bg-white/5",
                    )}
                  >
                    {highlight ? (
                      <span className="absolute top-2 right-2 rounded-full bg-[#F5C518] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-[#0A1E44]">
                        {t("productPitchPoint4Badge")}
                      </span>
                    ) : null}
                    <span
                      className={cn(
                        "flex size-8 items-center justify-center rounded-lg",
                        highlight
                          ? "bg-[#F5C518] text-[#0A1E44]"
                          : "bg-[#F5C518]/15 text-[#F5C518]",
                      )}
                    >
                      <Icon className="size-3.5 stroke-[1.75]" aria-hidden />
                    </span>
                    <span
                      className={cn(
                        "mt-2 text-[12px] font-semibold leading-snug",
                        highlight ? "text-[#F5C518]" : "text-white/90",
                      )}
                    >
                      {t(shortKey)}
                    </span>
                  </li>
                ))}
              </motion.ul>

              <motion.div
                variants={item}
                className="mt-5 flex items-center justify-center gap-2"
              >
                <ThemeToggle tone="onDark" />
                <LocaleSwitcher className="w-auto" tone="onDark" />
              </motion.div>
            </div>
          ) : (
            <motion.div
              variants={item}
              className="mt-5 flex items-center justify-center gap-2"
            >
              <ThemeToggle tone="onDark" />
              <LocaleSwitcher className="w-auto" tone="onDark" />
            </motion.div>
          )}
        </motion.div>
      </div>
    </>
  );
}
