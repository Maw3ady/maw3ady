"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { bookingAction } from "@/lib/booking/actions";
import {
  availabilitySchema,
  errorSchema,
  commandInput,
  type BookingMenu,
  type BookingAvailability,
  type BookingError,
  type Appointment,
  type ServiceCursor,
  type MenuService,
} from "@/lib/booking/policy";
import { calendarProof } from "@/lib/availability/calendar";
import { calendarAdd } from "@/lib/owner-hours/calendar";
import { bookingOccurrenceLabels, bookingTime } from "@/lib/booking/calendar";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import { useBookingMutation } from "./use-mutation";
import { QuoteSummary } from "./quote";
import { BookingServicePicker } from "./service-picker";
import styles from "./booking.module.css";

export function BookingWizard({
  shop,
  services,
  csrfToken,
  authenticated,
  customerReady,
  initialDate,
  appointment,
  servicesCursor = null,
}: {
  shop: Pick<BookingMenu["shop"], "shop_id" | "name" | "city_slug" | "slug">;
  services: BookingMenu["services"];
  csrfToken: string;
  authenticated: boolean;
  customerReady: boolean;
  initialDate: string;
  appointment?: Appointment;
  servicesCursor?: ServiceCursor | null;
}) {
  const [service, setService] = useState(
      appointment?.offering_options.selected_service?.service_id ?? "",
    ),
    [addons, setAddons] = useState<string[]>(
      appointment?.addons.map((a) => a.addon_id) ?? [],
    ),
    [staff, setStaff] = useState(appointment?.requested_staff_id ?? ""),
    [date, setDate] = useState(initialDate),
    [selected, setSelected] = useState(""),
    [notes, setNotes] = useState(""),
    [accepted, setAccepted] = useState(false),
    [ownerAttested, setOwnerAttested] = useState(false);
  const [result, setResult] = useState<BookingAvailability | null>(null),
    [error, setError] = useState<BookingError | null>(null),
    [pending, setPending] = useState(false),
    [hidden, setHidden] = useState(false);
  const epoch = useRef(0),
    request = useRef<AbortController | null>(null),
    resultHeading = useRef<HTMLHeadingElement>(null);
  const mutation = useBookingMutation(csrfToken, bookingAction, (receipt) => {
    window.location.assign(
      appointment?.mode === "owner"
        ? `/dashboard/appointments/${receipt.appointment_id}?shop=${receipt.shop_id}`
        : `/account/bookings/${receipt.appointment_id}`,
    );
  });
  const [offering, setOffering] = useState<MenuService | null>(
    appointment?.offering_options.selected_service ??
      services.find((item) => item.service_id === service) ??
      null,
  );
  const locked = mutation.busy || mutation.frozen !== null;
  useEffect(() => {
    if (result) resultHeading.current?.focus();
  }, [result]);
  function clear() {
    epoch.current++;
    request.current?.abort();
    setResult(null);
    setSelected("");
    setAccepted(false);
    setOwnerAttested(false);
    setError(null);
    setPending(false);
  }
  function change(fn: () => void) {
    clear();
    mutation.setDirty(true);
    fn();
  }
  useEffect(() => {
    const generations = epoch,
      requests = request;
    const hide = () => {
      generations.current++;
      requests.current?.abort();
      setResult(null);
      setSelected("");
      setAccepted(false);
      setHidden(true);
    };
    const show = (event: PageTransitionEvent) => {
      if (event.persisted) hide();
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", show);
    window.addEventListener("popstate", hide);
    return () => {
      generations.current++;
      requests.current?.abort();
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", show);
      window.removeEventListener("popstate", hide);
    };
  }, []);
  useEffect(() => {
    if (
      mutation.result?.status === "error" &&
      !mutation.result.uncertain &&
      !mutation.frozen
    ) {
      epoch.current++;
      request.current?.abort();
      setResult(null);
      setSelected("");
      setAccepted(false);
      setError(mutation.result.code);
    }
  }, [mutation.result, mutation.frozen]);
  async function find() {
    if (!service || locked) return;
    clear();
    const current = epoch.current,
      abort = new AbortController();
    request.current = abort;
    setPending(true);
    try {
      const body = appointment
        ? {
            appointment_id: appointment.appointment_id,
            expected_version: appointment.version,
            service_id: service,
            addon_ids: [...addons].sort(),
            staff_id: staff || null,
            local_date: date,
          }
        : {
            shop_id: shop.shop_id,
            service_id: service,
            addon_ids: [...addons].sort(),
            staff_id: staff || null,
            local_date: date,
          };
      const boundary = appointment
        ? "reschedule-availability"
        : authenticated && customerReady
          ? "customer-availability"
          : "availability";
      const response = await fetch(`/api/booking/${boundary}`, {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        signal: abort.signal,
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify(body),
      });
      const raw: unknown = await response.json();
      if (current !== epoch.current) return;
      if (!response.ok) {
        const failure = errorSchema.safeParse(raw);
        throw {
          code: failure.success
            ? failure.data.error.code
            : "temporarily_unavailable",
        };
      }
      const parsed = availabilitySchema.safeParse(raw);
      if (
        !parsed.success ||
        parsed.data.local_date !== date ||
        parsed.data.quote.service.service_id !== service ||
        parsed.data.quote.addons
          .map((a) => a.addon_id)
          .sort()
          .join(",") !== [...addons].sort().join(",")
      )
        throw { code: "temporarily_unavailable" };
      let proof: string;
      try {
        proof = await calendarProof(date);
      } catch {
        throw { code: "timezone_unavailable" };
      }
      if (response.headers.get("X-Maw3ady-Calendar") !== proof)
        throw { code: "timezone_unavailable" };
      if (current !== epoch.current) return;
      bookingOccurrenceLabels(parsed.data.slots.map((s) => s.starts_at));
      setResult(parsed.data);
    } catch (failure) {
      if (current === epoch.current && !abort.signal.aborted)
        setError(
          typeof failure === "object" &&
            failure !== null &&
            "code" in failure &&
            typeof failure.code === "string" &&
            Object.hasOwn(copy.errors, failure.code)
            ? (failure.code as BookingError)
            : "temporarily_unavailable",
        );
    } finally {
      if (current === epoch.current) setPending(false);
    }
  }
  async function submit() {
    if (
      !result ||
      !selected ||
      !accepted ||
      locked ||
      !customerReady ||
      (appointment?.mode === "owner" && !ownerAttested)
    )
      return;
    const common = {
      request_id: crypto.randomUUID(),
      service_id: service,
      addon_ids: [...addons].sort(),
      staff_id: staff || null,
      starts_at: selected,
      quote_fingerprint: result.quote.fingerprint,
    };
    const parsed = commandInput.safeParse(
      appointment
        ? {
            operation: "reschedule",
            acting_as: appointment.mode,
            ...common,
            appointment_id: appointment.appointment_id,
            expected_version: appointment.version,
            owner_attested: appointment.mode === "owner" && ownerAttested,
          }
        : {
            operation: "create",
            ...common,
            shop_id: shop.shop_id,
            customer_notes: notes.trim() || null,
          },
    );
    if (!parsed.success) {
      setError("invalid_request");
      return;
    }
    await mutation.send(parsed.data);
  }
  if (hidden)
    return (
      <p className={styles.notice}>
        <button
          type="button"
          className={styles.secondary}
          onClick={() => window.location.reload()}
        >
          {copy.refresh}
        </button>
      </p>
    );
  const labels = result
    ? bookingOccurrenceLabels(result.slots.map((s) => s.starts_at))
    : [];
  const chosen = result?.slots.find((s) => s.starts_at === selected);
  return (
    <div className={styles.grid}>
      <div className={styles.stack}>
        <section className={styles.card}>
          <h2>{appointment ? copy.reschedule : copy.title}</h2>
          {appointment && <p className={styles.muted}>{copy.moveIntro}</p>}
          <form
            className={styles.stack}
            aria-busy={pending || mutation.busy}
            onSubmit={(event) => {
              event.preventDefault();
              void find();
            }}
          >
            <fieldset className={styles.fields} disabled={locked}>
              <BookingServicePicker
                shopId={shop.shop_id}
                initialServices={services}
                initialCursor={servicesCursor}
                appointment={appointment}
                selected={offering}
                selectedId={service}
                csrfToken={csrfToken}
                disabled={locked}
                onSelect={(item) =>
                  change(() => {
                    setService(item?.service_id ?? "");
                    setOffering(item);
                    setAddons([]);
                    setStaff("");
                  })
                }
              />
              {offering && (
                <fieldset className={styles.fields}>
                  <legend>{copy.addons}</legend>
                  <p className={styles.muted}>{copy.extrasLimit}</p>
                  {offering.addons.length ? (
                    offering.addons.map((addon) => (
                      <label key={addon.addon_id} className={styles.check}>
                        <input
                          type="checkbox"
                          checked={addons.includes(addon.addon_id)}
                          disabled={
                            !addons.includes(addon.addon_id) &&
                            addons.length >= 10
                          }
                          onChange={(event) =>
                            change(() =>
                              setAddons((ids) =>
                                event.target.checked
                                  ? [...ids, addon.addon_id]
                                  : ids.filter((id) => id !== addon.addon_id),
                              ),
                            )
                          }
                        />
                        <span>
                          {addon.name} · USD {addon.price_usd}
                          <small>
                            +{addon.duration_minutes} {copy.minutes}
                            {addon.description ? ` · ${addon.description}` : ""}
                          </small>
                        </span>
                      </label>
                    ))
                  ) : (
                    <p className={styles.muted}>{copy.noAddons}</p>
                  )}
                  {addons.some(
                    (id) => !offering.addons.some((a) => a.addon_id === id),
                  ) && (
                    <p role="alert" className={styles.warning}>
                      {copy.errors.unavailable}
                      <button
                        type="button"
                        className={styles.secondary}
                        onClick={() => change(() => setAddons([]))}
                      >
                        {copy.reload}
                      </button>
                    </p>
                  )}
                </fieldset>
              )}
              <div className={styles.columns}>
                <div className={styles.field}>
                  <label htmlFor="booking-staff">{copy.staff}</label>
                  <select
                    id="booking-staff"
                    value={staff}
                    disabled={!offering}
                    onChange={(event) =>
                      change(() => setStaff(event.target.value))
                    }
                  >
                    <option value="">{copy.anyStaff}</option>
                    {offering?.staff.map((person) => (
                      <option key={person.staff_id} value={person.staff_id}>
                        {person.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className={styles.field}>
                  <label htmlFor="booking-date">{copy.date}</label>
                  <input
                    id="booking-date"
                    type="date"
                    required
                    value={date}
                    min={initialDate}
                    max={initialDate ? calendarAdd(initialDate, 30) : undefined}
                    onChange={(event) =>
                      change(() => setDate(event.target.value))
                    }
                  />
                </div>
              </div>
              <button
                type="submit"
                className={styles.button}
                disabled={!mutation.ready || pending || !offering || !date}
              >
                {pending ? copy.searching : copy.find}
              </button>
            </fieldset>
            <p className={styles.small}>{copy.timeZone}</p>
            <p className={styles.small}>{copy.draft}</p>
          </form>
        </section>
        {error && (
          <p role="alert" className={styles.warning}>
            {copy.errors[error]}
          </p>
        )}
        {result && (
          <section className={styles.card}>
            <h2 tabIndex={-1} ref={resultHeading}>
              {copy.slots}
            </h2>
            <p className={styles.muted}>{copy.advisory}</p>
            {!result.slots.length ? (
              <p role="status" className={styles.notice}>
                {copy.none}
              </p>
            ) : (
              <fieldset className={styles.slots} disabled={locked}>
                <legend className="sr-only">{copy.slots}</legend>
                {result.slots.map((slot, index) => (
                  <label key={slot.starts_at} className={styles.slot}>
                    <input
                      type="radio"
                      name="booking-slot"
                      value={slot.starts_at}
                      checked={selected === slot.starts_at}
                      onChange={() => {
                        setSelected(slot.starts_at);
                        setAccepted(false);
                        mutation.setDirty(true);
                      }}
                    />
                    <span>
                      {bookingTime(slot.starts_at, true)}
                      {labels[index] && (
                        <small>
                          {" "}
                          ({labels[index] === "first" ? "1" : "2"})
                        </small>
                      )}
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
          </section>
        )}
      </div>
      <aside className={styles.stack}>
        {result ? (
          <section className={styles.card}>
            <QuoteSummary quote={result.quote} appointment={appointment} />
            {chosen && (
              <>
                <hr className={styles.divider} />
                <p>
                  <strong>{bookingTime(chosen.starts_at, true)}</strong>
                </p>
                <p className={styles.muted}>
                  {copy.until}: {bookingTime(chosen.occupied_ends_at, true)}
                </p>
              </>
            )}
            {!authenticated ? (
              <div className={styles.stack}>
                <p className={styles.notice}>{copy.anonymous}</p>
                <Link
                  className={styles.button}
                  href={`/login?returnTo=${encodeURIComponent(`/${shop.city_slug}/${shop.slug}/book`)}`}
                >
                  {copy.signIn}
                </Link>
                <Link href="/signup">{copy.signUp}</Link>
              </div>
            ) : !customerReady ? (
              <p className={styles.notice}>
                {copy.profileIntro}{" "}
                <Link href="/account/bookings">{copy.profileTitle}</Link>
              </p>
            ) : (
              <form
                className={styles.stack}
                onSubmit={(event) => {
                  event.preventDefault();
                  void submit();
                }}
              >
                <fieldset
                  className={styles.fields}
                  disabled={locked || !chosen}
                >
                  {!appointment && (
                    <div className={styles.field}>
                      <label htmlFor="booking-notes">{copy.notes}</label>
                      <input
                        id="booking-notes"
                        type="text"
                        value={notes}
                        maxLength={2000}
                        onChange={(event) => {
                          setNotes(event.target.value);
                          mutation.setDirty(true);
                        }}
                      />
                    </div>
                  )}
                  <label className={styles.check}>
                    <input
                      type="checkbox"
                      required
                      checked={accepted}
                      onChange={(event) => setAccepted(event.target.checked)}
                    />
                    <span>{copy.accept}</span>
                  </label>
                  {appointment?.mode === "owner" && (
                    <label className={styles.check}>
                      <input
                        type="checkbox"
                        required
                        checked={ownerAttested}
                        onChange={(event) =>
                          setOwnerAttested(event.target.checked)
                        }
                      />
                      <span>{copy.ownerAttested}</span>
                    </label>
                  )}
                  <button
                    className={styles.button}
                    type="submit"
                    disabled={
                      !mutation.ready ||
                      !accepted ||
                      !chosen ||
                      (appointment?.mode === "owner" && !ownerAttested)
                    }
                  >
                    {mutation.busy
                      ? copy.booking
                      : appointment
                        ? copy.applyMove
                        : copy.book}
                  </button>
                </fieldset>
                {mutation.feedback}
              </form>
            )}
          </section>
        ) : (
          <section className={styles.card}>
            <h2>{shop.name}</h2>
            <p className={styles.muted}>{copy.intro}</p>
            <p className={styles.notice}>{copy.advisory}</p>
          </section>
        )}
      </aside>
    </div>
  );
}
