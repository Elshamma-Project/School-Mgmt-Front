"use client";

import { useEffect } from "react";

/** Synchronise `document.documentElement.lang` (le `<html>` vit dans `app/layout.tsx`). */
export function DocumentLang({ locale }: { locale: string }) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return null;
}
