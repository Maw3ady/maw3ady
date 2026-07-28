import type { Metadata } from "next";
import type { ReactNode } from "react";

import { en } from "@/lib/i18n/en";

import "./globals.css";

export const metadata: Metadata = {
  title: en.brand.name,
  description: en.brand.description,
};

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" dir="ltr">
      <body>
        <a
          href="#main-content"
          className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-white focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
        >
          {en.common.skipToContent}
        </a>
        {children}
      </body>
    </html>
  );
}
