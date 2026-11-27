"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AuthFormSkeleton } from "@/components/auth/auth-form-skeleton";
import { usePathname } from "@/i18n/navigation";

const MIN_SKELETON_MS = 320;

/** Carte auth : skeleton + transition sur login ↔ forgot-password. */
export function AuthFormSlot({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  const prevPathRef = useRef(pathname);
  const [showSkeleton, setShowSkeleton] = useState(false);

  useEffect(() => {
    if (prevPathRef.current === pathname) return;
    prevPathRef.current = pathname;

    if (reduceMotion) {
      setShowSkeleton(false);
      return;
    }

    setShowSkeleton(true);
    const timer = window.setTimeout(() => setShowSkeleton(false), MIN_SKELETON_MS);
    return () => window.clearTimeout(timer);
  }, [pathname, reduceMotion]);

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={showSkeleton ? `skeleton:${pathname}` : pathname}
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
        transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
        {showSkeleton ? <AuthFormSkeleton /> : children}
      </motion.div>
    </AnimatePresence>
  );
}
