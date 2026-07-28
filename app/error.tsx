"use client";

import { en } from "@/lib/i18n/en";

interface ErrorPageProps {
  reset: () => void;
}

export default function ErrorPage({ reset }: ErrorPageProps) {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-screen max-w-xl items-center px-6 py-16 text-center"
    >
      <section className="space-y-4">
        <h1 className="text-3xl font-semibold text-primary">
          {en.errors.unexpectedTitle}
        </h1>
        <p className="text-foreground/75">{en.errors.unexpectedMessage}</p>
        <button
          type="button"
          className="min-h-11 rounded-md bg-accent px-5 py-2.5 font-medium text-white transition-colors hover:bg-accent-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          onClick={reset}
        >
          {en.common.tryAgain}
        </button>
      </section>
    </main>
  );
}
