"use client";

import type { ReactNode } from "react";
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  ShieldCheck,
  Users,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { AuthNightBees } from "@/components/auth/auth-night-bees";
import { LoginBrand } from "@/components/auth/login-brand";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";

type AuthHeroPanelProps = {
  schoolId: string;
  lead?: ReactNode;
  showProductPitch?: boolean;
};

const FEATURES = [
  {
    shortKey: "productPitchPoint1Short" as const,
    detailKey: "productPitchPoint1" as const,
    Icon: ClipboardList,
  },
  {
    shortKey: "productPitchPoint2Short" as const,
    detailKey: "productPitchPoint2" as const,
    Icon: CalendarDays,
  },
  {
    shortKey: "productPitchPoint3Short" as const,
    detailKey: "productPitchPoint3" as const,
    Icon: Users,
  },
  {
    shortKey: "productPitchPoint4Short" as const,
    detailKey: "productPitchPoint4" as const,
    Icon: BarChart3,
  },
];

/** Marque auth : simple sur mobile ; panneau héros desktop (clair / noir). */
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

      {/* Desktop — jour = même --ios-bg que le formulaire ; nuit = noir */}
      <div className="relative hidden min-h-0 w-1/2 overflow-hidden bg-[var(--ios-bg)] transition-[background-color] duration-500 ease-[var(--ease-emphasized)] lg:flex lg:flex-col lg:items-center lg:justify-center lg:px-8 lg:py-6 dark:bg-black">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          {/* Halo discret — un coin haut, un coin bas */}
          <motion.div
            className="absolute -top-24 -left-16 size-[220px] rounded-full bg-[#F5C518]/10 blur-3xl dark:bg-[#F5C518]/14"
            animate={
              reduceMotion
                ? undefined
                : { x: [0, 10, 0], y: [0, 8, 0], opacity: [0.55, 0.85, 0.55] }
            }
            transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute -right-20 -bottom-16 size-[200px] rounded-full bg-[#0A1E44]/[0.03] blur-3xl dark:bg-[#F5C518]/10"
            animate={
              reduceMotion
                ? undefined
                : { x: [0, -8, 0], y: [0, -10, 0], opacity: [0.45, 0.75, 0.45] }
            }
            transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
          />

          {/* Nuit : fondu vers le panneau droit */}
          <div className="absolute inset-y-0 right-0 hidden w-28 bg-gradient-to-r from-transparent via-[color-mix(in_srgb,var(--ios-bg)_35%,transparent)] to-[var(--ios-bg)] dark:block" />
          <div className="absolute inset-y-0 right-0 hidden w-16 bg-gradient-to-r from-transparent to-[var(--ios-bg)] opacity-80 blur-md dark:block" />

          <AuthNightBees />
        </div>

        {/* Trait vertical — hauteur réduite, ne touche pas les bords */}
        <div
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-0 z-[2] h-[min(420px,58%)] w-px -translate-y-1/2 bg-[var(--ios-separator)] dark:bg-white/12"
        />

        <motion.div
          className="relative z-[1] flex w-full max-w-[380px] flex-col items-center text-center"
          variants={container}
          initial="hidden"
          animate="show"
        >
          <motion.div variants={item} className="w-full">
            {lead ?? <LoginBrand schoolId={schoolId} embedded heroPanel />}
          </motion.div>

          {showProductPitch ? (
            <div className="mt-4 w-full">
              <motion.p
                variants={item}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#F5C518]/45 bg-[#F5C518]/14 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#0A1E44] dark:border-[#F5C518]/35 dark:bg-[#F5C518]/12 dark:text-[#F5C518]"
              >
                <ShieldCheck
                  className="size-3 stroke-[2] text-[#C9A012] dark:text-[#F5C518]"
                  aria-hidden
                />
                {t("productSecureBadge")}
              </motion.p>

              <motion.p
                variants={item}
                className="mt-3 text-[1.25rem] font-bold tracking-[-0.03em] text-[#0A1E44] xl:text-[1.4rem] dark:text-white"
              >
                {t("productPitchTitle")}
              </motion.p>
              <motion.p
                variants={item}
                className="mt-2 text-[13px] leading-relaxed text-[#5B6578] dark:text-white/75"
              >
                {t("productPitchBody")}
              </motion.p>

              <motion.ul
                variants={item}
                className="mt-4 grid grid-cols-2 gap-2.5 text-left"
              >
                {FEATURES.map(({ shortKey, detailKey, Icon }) => (
                  <motion.li
                    key={shortKey}
                    title={t(detailKey)}
                    whileHover={
                      reduceMotion ? undefined : { y: -2, scale: 1.015 }
                    }
                    transition={{ duration: 0.2, ease }}
                    className="group relative flex min-h-[96px] flex-col items-center overflow-hidden rounded-2xl bg-white p-3.5 text-center shadow-[var(--ios-shadow)] ring-1 ring-[#0A1E44]/[0.06] transition-[box-shadow,background-color,ring-color] duration-[var(--duration-normal)] hover:ring-[#0A1E44]/12 dark:bg-white/[0.06] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] dark:ring-white/12 dark:hover:bg-white/[0.1] dark:hover:ring-white/20"
                  >
                    <div
                      aria-hidden
                      className="pointer-events-none absolute -top-8 -right-8 size-20 rounded-full bg-[#F5C518]/[0.16] blur-2xl dark:bg-[#F5C518]/10"
                    />

                    <span className="relative flex size-9 items-center justify-center rounded-xl bg-white text-[#0A1E44] shadow-[0_1px_2px_rgba(10,30,68,0.06)] ring-1 ring-[#F5C518]/35 group-hover:ring-[#F5C518]/55 dark:bg-[#F5C518]/15 dark:text-[#F5C518] dark:shadow-none dark:ring-[#F5C518]/25">
                      <Icon className="size-4 stroke-[1.75]" aria-hidden />
                    </span>

                    <div className="relative mt-auto w-full pt-3">
                      <p className="text-[12.5px] font-semibold leading-snug tracking-[-0.01em] text-[#0A1E44] dark:text-white">
                        {t(shortKey)}
                      </p>
                      <p className="mt-1 line-clamp-2 text-[10.5px] leading-snug text-[#6B7285] dark:text-white/55">
                        {t(detailKey)}
                      </p>
                    </div>
                  </motion.li>
                ))}
              </motion.ul>

              <motion.div
                variants={item}
                className="mt-5 flex items-center justify-center gap-2"
              >
                <ThemeToggle tone="hero" />
                <LocaleSwitcher className="w-auto" tone="hero" />
              </motion.div>
            </div>
          ) : (
            <motion.div
              variants={item}
              className="mt-5 flex items-center justify-center gap-2"
            >
              <ThemeToggle tone="hero" />
              <LocaleSwitcher className="w-auto" tone="hero" />
            </motion.div>
          )}
        </motion.div>
      </div>
    </>
  );
}
