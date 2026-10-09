import Link from "next/link";

import { authCopy } from "@/lib/i18n/auth";
import { en } from "@/lib/i18n/en";

export default function HomePage() {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-screen max-w-3xl items-center px-6 py-16"
    >
      <section className="space-y-6">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-secondary-600">
          {authCopy.home.eyebrow}
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-primary sm:text-5xl">
          {en.brand.name}
        </h1>
        <p className="max-w-2xl text-lg leading-8 text-foreground/75">
          {en.brand.description}
        </p>
        <p className="max-w-xl text-base leading-7 text-primary-800">
          {authCopy.home.description}
        </p>
        <div className="home-account-links">
          <Link href="/signup" className="auth-button">
            {authCopy.navigation.signup}
          </Link>
          <Link href="/login" className="auth-text-link">
            {authCopy.navigation.login}
          </Link>
          <Link href="/account" className="auth-text-link">
            {authCopy.navigation.account}
          </Link>
        </div>
      </section>
    </main>
  );
}
