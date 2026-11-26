import type { ReactNode } from "react";
import "./globals.css";

type RootLayoutProps = {
  children: ReactNode;
};

/**
 * Next.js 16 exige `<html>` et `<body>` dans le layout racine
 * (https://nextjs.org/docs/messages/missing-root-layout-tags).
 * `lang` est synchronisé par `DocumentLang` dans `app/[locale]/layout.tsx`.
 */
export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html className="h-full antialiased" suppressHydrationWarning>
      {/* suppressHydrationWarning : extensions / outil Cursor injectent parfois style sur body */}
      <body className="min-h-full font-sans" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
