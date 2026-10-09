import Link from "next/link";
import type { ReactNode } from "react";

import { authCopy } from "@/lib/i18n/auth";
import { en } from "@/lib/i18n/en";

interface AuthShellProps {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
}: AuthShellProps) {
  return (
    <div className="auth-shell">
      <aside className="auth-brand" aria-label={en.brand.name}>
        <Link
          href="/"
          className="auth-wordmark"
          aria-label={authCopy.navigation.home}
        >
          {en.brand.name}
          <span aria-hidden="true">.</span>
        </Link>
        <div className="auth-brand-story">
          <p className="auth-eyebrow">{authCopy.brand.eyebrow}</p>
          <p className="auth-brand-title">{authCopy.brand.title}</p>
          <p className="auth-brand-description">{authCopy.brand.description}</p>
          <div className="auth-brand-art" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </div>
        <p className="auth-brand-footnote">{authCopy.brand.footnote}</p>
      </aside>
      <main id="main-content" className="auth-main" tabIndex={-1}>
        <div className="auth-panel">
          <header className="auth-heading">
            <p className="auth-eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
            <p>{description}</p>
          </header>
          {children}
        </div>
      </main>
    </div>
  );
}
