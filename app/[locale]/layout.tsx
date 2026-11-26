import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { DocumentLang } from "@/components/providers/document-lang";
import { StoreHydration } from "@/components/providers/store-hydration";
import { AppToaster } from "@/components/ui/toaster";
import { BEE_SM_BRAND } from "@/lib/brand/assets";
import { routing } from "@/i18n/routing";

type LocaleLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

/**
 * Pas de `cookies()` ici : évite de forcer toute la route en dynamique
 * (accélère le premier paint). Le thème est appliqué côté client (theme-store).
 * `<html>` / `<body>` sont dans `app/layout.tsx` (exigence Next.js 16).
 */
export const instant = false;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000",
  ),
  title: {
    default: "Bee SM — School Management System",
    template: "%s · Bee SM",
  },
  description:
    "Bee SM — School Management System. Notes, bulletins, emplois du temps et administration scolaire.",
  applicationName: "Bee SM",
  authors: [{ name: BEE_SM_BRAND.kobeName, url: BEE_SM_BRAND.kobeUrl }],
  creator: BEE_SM_BRAND.kobeName,
  publisher: BEE_SM_BRAND.kobeName,
  keywords: [
    BEE_SM_BRAND.name,
    BEE_SM_BRAND.product,
    "gestion scolaire",
    "bulletins",
    BEE_SM_BRAND.kobeName,
  ],
  icons: {
    icon: [
      { url: BEE_SM_BRAND.faviconPath, sizes: "32x32", type: "image/png" },
      { url: BEE_SM_BRAND.logoPath, type: "image/webp" },
    ],
    shortcut: [BEE_SM_BRAND.faviconPath],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    siteName: BEE_SM_BRAND.name,
    title: `${BEE_SM_BRAND.name} — ${BEE_SM_BRAND.product}`,
    description:
      "Bee SM — School Management System. Grades, report cards, timetables and school administration.",
    images: [
      {
        url: BEE_SM_BRAND.ogPath,
        width: 512,
        height: 512,
        alt: BEE_SM_BRAND.name,
      },
    ],
  },
  twitter: {
    card: "summary",
    title: `${BEE_SM_BRAND.name} — ${BEE_SM_BRAND.product}`,
    description:
      "Bee SM — School Management System. Grades, report cards, timetables and school administration.",
    images: [BEE_SM_BRAND.ogPath],
  },
};

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <NextIntlClientProvider messages={messages}>
      <DocumentLang locale={locale} />
      <StoreHydration />
      {children}
      <AppToaster />
    </NextIntlClientProvider>
  );
}
