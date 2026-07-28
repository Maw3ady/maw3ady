import { en } from "@/lib/i18n/en";

export default function Loading() {
  return (
    <main
      id="main-content"
      className="flex min-h-screen items-center justify-center px-6"
    >
      <p role="status" className="text-sm font-medium text-primary">
        {en.common.loading}
      </p>
    </main>
  );
}
