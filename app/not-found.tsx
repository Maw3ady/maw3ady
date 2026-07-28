import Link from "next/link";

import { en } from "@/lib/i18n/en";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-screen max-w-xl items-center px-6 py-16 text-center"
    >
      <section className="space-y-4">
        <h1 className="text-3xl font-semibold text-primary">
          {en.errors.notFoundTitle}
        </h1>
        <p className="text-foreground/75">{en.errors.notFoundMessage}</p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-md bg-accent px-5 py-2.5 font-medium text-white transition-colors hover:bg-accent-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          {en.common.returnHome}
        </Link>
      </section>
    </main>
  );
}
