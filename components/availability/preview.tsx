"use client";
import { useEffect, useRef, useState } from "react";
import { previewCopy as copy } from "@/lib/i18n/availability";
import {
  calendarProof,
  instantLabel,
  occurrenceLabels,
} from "@/lib/availability/calendar";
import {
  previewSchema,
  errorSchema,
  type Preview,
  type PreviewError,
} from "@/lib/availability/policy";
import { previewOptions, type ChoicePage } from "@/lib/availability/options";

export function ScheduleFitPreview({
  shops,
  csrfToken,
  initialDate,
  initialShop = "",
}: {
  shops: { shop_id: string; name: string }[];
  csrfToken: string;
  initialDate: string;
  initialShop?: string;
}) {
  const [shop, setShop] = useState(initialShop),
    [service, setService] = useState(""),
    [staff, setStaff] = useState(""),
    [date, setDate] = useState(initialDate);
  const [services, setServices] = useState<ChoicePage>({
      items: [],
      next: null,
    }),
    [people, setPeople] = useState<ChoicePage>({ items: [], next: null });
  const [loading, setLoading] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState<PreviewError | null>(null),
    [result, setResult] = useState<Preview | null>(null);
  const epoch = useRef(0),
    optionsEpoch = useRef(0),
    request = useRef<AbortController | null>(null);
  function clear() {
    epoch.current++;
    request.current?.abort();
    setResult(null);
    setError(null);
    setPending(false);
  }
  useEffect(() => {
    const current = ++optionsEpoch.current;
    let active = true;
    setServices({ items: [], next: null });
    setPeople({ items: [], next: null });
    if (!shop) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void Promise.all(
      ["services", "staff"].map((kind) =>
        previewOptions({ shop_id: shop, kind, cursor: null, csrfToken }),
      ),
    )
      .then(([s, p]) => {
        if (!active || current !== optionsEpoch.current) return;
        if (!s || !p) setError("preview_denied");
        else {
          setServices(s);
          setPeople(p);
        }
      })
      .catch(() => {
        if (active && current === optionsEpoch.current)
          setError("preview_unavailable");
      })
      .finally(() => {
        if (active && current === optionsEpoch.current) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [shop, csrfToken]);
  useEffect(() => {
    // Invalidate both request kinds synchronously before a document can enter
    // BFCache. Retained selectors are private context too, not just results.
    const cancel = () => {
      epoch.current++;
      optionsEpoch.current++;
      request.current?.abort();
    };
    const hide = () => {
      cancel();
      setShop("");
      setService("");
      setStaff("");
      setDate("");
      setServices({ items: [], next: null });
      setPeople({ items: [], next: null });
      setError(null);
      setLoading(false);
      setResult(null);
      setPending(false);
    };
    const show = (event: PageTransitionEvent) => {
      if (event.persisted) hide();
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", show);
    return () => {
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", show);
      cancel();
    };
  }, []);
  async function page(kind: "services" | "staff", cursor: ChoicePage["next"]) {
    clear();
    const current = ++optionsEpoch.current;
    setLoading(true);
    if (kind === "services") setService("");
    else setStaff("");
    try {
      const choices = await previewOptions({
        shop_id: shop,
        kind,
        cursor,
        csrfToken,
      });
      if (current !== optionsEpoch.current) return;
      if (choices) {
        if (kind === "services") setServices(choices);
        else setPeople(choices);
      } else setError("preview_denied");
    } catch {
      if (current === optionsEpoch.current) setError("preview_unavailable");
    } finally {
      if (current === optionsEpoch.current) setLoading(false);
    }
  }
  async function preview() {
    clear();
    const current = epoch.current,
      abort = new AbortController();
    request.current = abort;
    setPending(true);
    try {
      const response = await fetch("/api/owner/schedule-fit", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        signal: abort.signal,
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          shop_id: shop,
          service_id: service,
          staff_id: staff || null,
          local_date: date,
        }),
      });
      const raw: unknown = await response.json();
      if (current !== epoch.current) return;
      if (!response.ok) {
        const parsed = errorSchema.safeParse(raw);
        setError(
          parsed.success ? parsed.data.error.code : "preview_unavailable",
        );
        return;
      }
      const parsed = previewSchema.safeParse(raw);
      if (
        !parsed.success ||
        parsed.data.shop.shop_id !== shop ||
        parsed.data.service.service_id !== service ||
        parsed.data.query.local_date !== date ||
        parsed.data.query.staff_id !== (staff || null)
      ) {
        setError("preview_unavailable");
        return;
      }
      let proof: string;
      try {
        proof = await calendarProof(date);
      } catch {
        if (current === epoch.current) setError("timezone_unavailable");
        return;
      }
      if (response.headers.get("X-Maw3ady-Calendar") !== proof) {
        if (current === epoch.current) setError("timezone_unavailable");
        return;
      }
      if (current === epoch.current) setResult(parsed.data);
    } catch (failure) {
      if (
        current === epoch.current &&
        !(failure instanceof DOMException && failure.name === "AbortError")
      )
        setError("preview_unavailable");
    } finally {
      if (current === epoch.current) setPending(false);
    }
  }
  const occurrences = result
    ? occurrenceLabels(result.candidates.map((c) => c.starts_at))
    : [];
  return (
    <>
      <p className="account-card">{copy.readAccess}</p>
      <form
        className="auth-form"
        onSubmit={(e) => {
          e.preventDefault();
          void preview();
        }}
        aria-busy={pending || loading}
      >
        <div className="auth-field">
          <label htmlFor="preview-shop">{copy.shop}</label>
          <select
            id="preview-shop"
            required
            value={shop}
            onChange={(e) => {
              clear();
              setService("");
              setStaff("");
              setShop(e.target.value);
            }}
          >
            <option value="">{copy.shop}</option>
            {shops.map((s) => (
              <option key={s.shop_id} value={s.shop_id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="auth-field">
          <label htmlFor="preview-service">{copy.service}</label>
          <select
            id="preview-service"
            required
            disabled={loading || !shop}
            value={service}
            onChange={(e) => {
              clear();
              setService(e.target.value);
            }}
          >
            <option value="">{copy.choose}</option>
            {services.items.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <div className="shop-links">
            <button
              type="button"
              className="auth-text-link"
              disabled={loading || !shop}
              onClick={() => void page("services", null)}
            >
              {copy.firstServices}
            </button>
            {services.next && (
              <button
                type="button"
                className="auth-text-link"
                disabled={loading}
                onClick={() => void page("services", services.next)}
              >
                {copy.nextServices}
              </button>
            )}
          </div>
        </div>
        <div className="auth-field">
          <label htmlFor="preview-staff">{copy.staff}</label>
          <select
            id="preview-staff"
            value={staff}
            disabled={loading || !shop}
            aria-describedby="preview-staff-hint"
            onChange={(e) => {
              clear();
              setStaff(e.target.value);
            }}
          >
            <option value="">{copy.any}</option>
            {people.items.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <p id="preview-staff-hint">{copy.staffHint}</p>
          <div className="shop-links">
            <button
              type="button"
              className="auth-text-link"
              disabled={loading || !shop}
              onClick={() => void page("staff", null)}
            >
              {copy.firstStaff}
            </button>
            {people.next && (
              <button
                type="button"
                className="auth-text-link"
                disabled={loading}
                onClick={() => void page("staff", people.next)}
              >
                {copy.nextStaff}
              </button>
            )}
          </div>
        </div>
        <div className="auth-field">
          <label htmlFor="preview-date">{copy.date}</label>
          <input
            id="preview-date"
            type="date"
            required
            value={date}
            aria-describedby={error ? "preview-error" : undefined}
            onChange={(e) => {
              clear();
              setDate(e.target.value);
            }}
          />
        </div>
        {error && (
          <p id="preview-error" role="alert" className="auth-alert">
            {copy.errors[error]}
          </p>
        )}
        <button
          type="submit"
          className="auth-button"
          disabled={pending || loading || !shop || !service}
        >
          {result ? copy.refresh : copy.submit}
        </button>
        <p role="status" aria-live="polite">
          {loading
            ? copy.loading
            : pending
              ? copy.pending
              : result
                ? result.candidates.length
                  ? copy.success
                  : copy.empty
                : ""}
        </p>
      </form>
      {result && (
        <section
          aria-label={copy.title}
          className="schedule-fit-results [overflow-wrap:anywhere]"
        >
          <h2>
            {result.shop.name} · {result.service.name}
          </h2>
          <p>{copy.freshness}</p>
          <p>
            {copy.snapshot}:{" "}
            <time dateTime={result.evaluated_at}>{result.evaluated_at}</time>
          </p>
          <p>{copy.timezone}</p>
          <ul className="grid list-none gap-4 p-0">
            {result.candidates.map((c, i) => (
              <li className="account-card" key={c.starts_at}>
                <h3>
                  {copy.start}:{" "}
                  <time dateTime={c.starts_at}>
                    {instantLabel(c.starts_at)}
                  </time>
                  {occurrences[i] && <span> — {copy[occurrences[i]]}</span>}
                </h3>
                <p>
                  {copy.serviceEnd}:{" "}
                  <time dateTime={c.service_ends_at}>
                    {instantLabel(c.service_ends_at)}
                  </time>
                </p>
                <p>
                  {copy.bufferEnd}:{" "}
                  <time dateTime={c.required_ends_at}>
                    {instantLabel(c.required_ends_at)}
                  </time>
                </p>
                <p>
                  {copy.staffWitnesses}:{" "}
                  {c.qualifying_staff_ids
                    .map(
                      (id) => result.staff.find((s) => s.staff_id === id)!.name,
                    )
                    .join(", ")}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
