"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  appointmentServicesSchema,
  publicServicesSchema,
  errorSchema,
  BookingFailure,
  type Appointment,
  type BookingError,
  type MenuService,
  type ServiceCursor,
} from "@/lib/booking/policy";
import { boundedJson } from "@/lib/booking/transport";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import styles from "./booking.module.css";

export function BookingServicePicker({
  shopId,
  initialServices,
  initialCursor,
  appointment,
  selected,
  selectedId,
  csrfToken,
  disabled,
  onSelect,
}: {
  shopId: string;
  initialServices: MenuService[];
  initialCursor: ServiceCursor | null;
  appointment?: Appointment;
  selected: MenuService | null;
  selectedId: string;
  csrfToken: string;
  disabled: boolean;
  onSelect: (service: MenuService | null) => void;
}) {
  const [page, setPage] = useState({
    services: initialServices,
    next: initialCursor,
    loaded: !appointment,
  });
  const [pending, setPending] = useState(false),
    [error, setError] = useState<BookingError | null>(null);
  const epoch = useRef(0),
    request = useRef<AbortController | null>(null),
    initialRead = useRef(false);
  const appointmentId = appointment?.appointment_id,
    mode = appointment?.mode,
    ownerShop = mode === "owner" ? shopId : null;
  const load = useCallback(
    async (cursor: ServiceCursor | null) => {
      if (disabled) return;
      const current = ++epoch.current,
        abort = new AbortController();
      request.current?.abort();
      request.current = abort;
      const timeout = window.setTimeout(() => abort.abort(), 30000);
      setPending(true);
      setError(null);
      try {
        const response = await fetch(
          `/api/booking/${appointmentId ? "reschedule-services" : "services"}`,
          {
            method: "POST",
            credentials: "same-origin",
            cache: "no-store",
            signal: abort.signal,
            headers: {
              "Content-Type": "application/json",
              "X-CSRF-Token": csrfToken,
            },
            body: JSON.stringify(
              appointmentId
                ? {
                    appointment_id: appointmentId,
                    shop_id: ownerShop,
                    cursor,
                    page_size: 25,
                  }
                : { shop_id: shopId, cursor, page_size: 25 },
            ),
          },
        );
        const raw = await boundedJson(
          response,
          abort.signal,
          1048576,
          "calculation_limit_exceeded",
          "temporarily_unavailable",
        );
        if (current !== epoch.current) return;
        if (!response.ok) {
          const failure = errorSchema.safeParse(raw);
          throw new BookingFailure(
            failure.success
              ? failure.data.error.code
              : "temporarily_unavailable",
          );
        }
        if (appointmentId) {
          const parsed = appointmentServicesSchema.safeParse(raw);
          if (
            !parsed.success ||
            parsed.data.appointment_id !== appointmentId ||
            parsed.data.mode !== mode
          )
            throw new BookingFailure("temporarily_unavailable");
          setPage({
            services: parsed.data.services,
            next: parsed.data.next_cursor,
            loaded: true,
          });
        } else {
          const parsed = publicServicesSchema.safeParse(raw);
          if (!parsed.success || parsed.data.shop_id !== shopId)
            throw new BookingFailure("temporarily_unavailable");
          setPage({
            services: parsed.data.services,
            next: parsed.data.next_cursor,
            loaded: true,
          });
        }
      } catch (failure) {
        if (current === epoch.current)
          setError(
            failure instanceof BookingFailure
              ? failure.code
              : "temporarily_unavailable",
          );
      } finally {
        window.clearTimeout(timeout);
        if (current === epoch.current) setPending(false);
      }
    },
    [appointmentId, csrfToken, disabled, mode, ownerShop, shopId],
  );
  useEffect(() => {
    if (appointmentId && !initialRead.current && !disabled) {
      initialRead.current = true;
      void load(null);
    }
  }, [appointmentId, disabled, load]);
  useEffect(() => {
    const generations = epoch,
      requests = request;
    const cancel = () => {
      generations.current++;
      requests.current?.abort();
    };
    window.addEventListener("pagehide", cancel);
    return () => {
      cancel();
      initialRead.current = false;
      window.removeEventListener("pagehide", cancel);
    };
  }, []);
  const retained =
    selected !== null &&
    !page.services.some((item) => item.service_id === selected.service_id);
  const options = retained ? [selected, ...page.services] : page.services;
  return (
    <div className={styles.stack} aria-busy={pending}>
      <div className={styles.field}>
        <label htmlFor="booking-service">{copy.service}</label>
        <select
          id="booking-service"
          value={selectedId}
          disabled={disabled}
          required
          onChange={(event) =>
            onSelect(
              options.find((item) => item.service_id === event.target.value) ??
                null,
            )
          }
        >
          <option value="">{copy.chooseService}</option>
          {options.map((item) => (
            <option key={item.service_id} value={item.service_id}>
              {item.name} · USD {item.price_usd}
            </option>
          ))}
        </select>
        {retained && <p className={styles.small}>{copy.selectedServiceKept}</p>}
      </div>
      {page.loaded && !page.services.length && (
        <p role="status" className={styles.muted}>
          {copy.noServicesPage}
        </p>
      )}
      <nav className={styles.actions} aria-label={copy.servicePagination}>
        <button
          type="button"
          className={styles.secondary}
          disabled={disabled || pending}
          onClick={() => void load(null)}
        >
          {page.loaded ? copy.firstServices : copy.loadServices}
        </button>
        {page.next && (
          <button
            type="button"
            className={styles.secondary}
            disabled={disabled || pending}
            onClick={() => void load(page.next)}
          >
            {copy.moreServices}
          </button>
        )}
      </nav>
      {pending && <p role="status">{copy.loadingServices}</p>}
      {error && (
        <p role="alert" className={styles.warning}>
          {error === "calculation_limit_exceeded"
            ? copy.servicePageUnavailable
            : copy.errors[error]}
        </p>
      )}
    </div>
  );
}
