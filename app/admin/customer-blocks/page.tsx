import Link from "next/link";
import { redirect } from "next/navigation";
import { getFormContext } from "@/lib/auth/server";
import { loadPlatformBlocksPage } from "@/lib/booking/page-server";
import { RestrictionForm } from "@/components/booking/restriction-form";
import { BookingShell } from "@/components/booking/shell";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import styles from "@/components/booking/booking.module.css";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function PlatformBlocksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { query, mfaRequired, allowed, restriction } =
    await loadPlatformBlocksPage(await searchParams);
  if (mfaRequired) redirect("/admin/mfa");
  const { csrfToken } = await getFormContext();
  return (
    <BookingShell title={copy.platformTitle}>
      <div className={styles.stack}>
        <Link href="/admin">{copy.admin}</Link>
        {allowed ? (
          <>
            <p className={styles.notice}>{copy.inspectHelp}</p>
            <form className={styles.card} method="get">
              <div className={styles.field}>
                <label htmlFor="block-user">{copy.userId}</label>
                <input
                  id="block-user"
                  name="user"
                  type="text"
                  required
                  maxLength={36}
                  defaultValue={
                    typeof query.user === "string" && query.user.length <= 36
                      ? query.user
                      : ""
                  }
                />
              </div>
              <button className={styles.secondary} type="submit">
                {copy.inspect}
              </button>
            </form>
            {restriction ? (
              <RestrictionForm
                restriction={restriction}
                csrfToken={csrfToken}
              />
            ) : (
              query.user !== undefined && (
                <p role="alert" className={styles.warning}>
                  {copy.privateUnavailable}
                </p>
              )
            )}
          </>
        ) : (
          <p role="alert" className={styles.warning}>
            {copy.privateUnavailable}
          </p>
        )}
      </div>
    </BookingShell>
  );
}
