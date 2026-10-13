"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { submitShopAction } from "@/lib/shops/actions";
import {
  applicationSchema,
  categories,
  emptyDraft,
  normalizeShopSlug,
  type ApplicationDraft,
  type Locality,
  type ShopActionState,
} from "@/lib/shops/policy";
import { shopCopy as copy } from "@/lib/i18n/shops";

const stepFields: (keyof ApplicationDraft)[][] = [
  ["name", "slug", "description"],
  ["categories"],
  ["city_id", "neighborhood_id", "address_line"],
  ["phone", "email"],
  [],
];

export function OnboardingWizard({
  catalog,
  csrfToken,
}: {
  catalog: Locality[];
  csrfToken: string;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<ApplicationDraft>({ ...emptyDraft });
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [outcome, setOutcome] = useState<ShopActionState | null>(null);
  const [pending, setPending] = useState(false);
  const intent = useRef<{ key: string; draft: ApplicationDraft } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const notice = useRef<HTMLDivElement>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(emptyDraft);
  const uncertain = outcome?.status === "error" && outcome.uncertain;
  useEffect(() => {
    if (outcome?.status === "success")
      router.push(`/dashboard?shop=${outcome.shopId}`);
  }, [outcome, router]);
  useEffect(() => {
    heading.current?.focus();
  }, [step]);
  useEffect(() => {
    if (outcome || Object.keys(errors).length) notice.current?.focus();
  }, [outcome, errors]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    if (dirty && outcome?.status !== "success")
      window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, outcome]);
  const locality = catalog.find((item) => item.id === draft.city_id);
  function change<K extends keyof ApplicationDraft>(
    field: K,
    value: ApplicationDraft[K],
  ) {
    if (pending || uncertain) return;
    intent.current = null;
    setDraft((current) => ({
      ...current,
      [field]: value,
      ...(field === "city_id" ? { neighborhood_id: "" } : {}),
    }));
    setErrors({});
    setOutcome(null);
  }
  function validate(all = false) {
    const result = applicationSchema.safeParse(draft);
    const found: Record<string, string> = {};
    if (!result.success)
      for (const issue of result.error.issues) {
        const field = String(issue.path[0]);
        if (all || stepFields[step].includes(field as keyof ApplicationDraft))
          found[field] ??= issue.message;
      }
    if ((all || step === 2) && !locality)
      found.city_id = copy.validation.city_id;
    if (
      (all || step === 2) &&
      draft.neighborhood_id &&
      !locality?.neighborhoods.some((n) => n.id === draft.neighborhood_id)
    )
      found.neighborhood_id = copy.validation.neighborhood_id;
    setErrors(found);
    return !Object.keys(found).length;
  }
  async function submit() {
    if (pending || !validate(true)) return;
    intent.current ??= {
      key: crypto.randomUUID(),
      draft: structuredClone(draft),
    };
    const form = new FormData();
    form.set("csrfToken", csrfToken);
    form.set("request_id", intent.current.key);
    form.set("application", JSON.stringify(intent.current.draft));
    setPending(true);
    try {
      setOutcome(await submitShopAction(form));
    } catch {
      setOutcome({ status: "error", code: "unknown", uncertain: true });
    } finally {
      setPending(false);
    }
  }
  function field(
    name: Exclude<keyof ApplicationDraft, "categories">,
    label: string,
    maximum: number,
    hint?: string,
  ) {
    return (
      <div className="auth-field">
        <label htmlFor={`shop-${name}`}>{label}</label>
        <input
          id={`shop-${name}`}
          value={draft[name]}
          maxLength={maximum}
          onChange={(e) => change(name, e.target.value)}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={hint ? `hint-${name}` : undefined}
        />
        {hint && (
          <p id={`hint-${name}`} className="auth-field-hint">
            {hint}
          </p>
        )}
      </div>
    );
  }
  if (outcome?.status === "success")
    return (
      <div className="auth-notice auth-notice-success" role="status">
        <p>{copy.success}</p>
        <Link className="auth-text-link" href="/dashboard">
          {copy.applications}
        </Link>
      </div>
    );
  return (
    <div className="shop-wizard">
      <p className="auth-notice">{copy.draftWarning}</p>
      <ol className="shop-steps" aria-label={copy.title}>
        {copy.steps.map((label, index) => (
          <li key={label} aria-current={step === index ? "step" : undefined}>
            <span>{index + 1}</span>
            {label}
          </li>
        ))}
      </ol>
      <h2 ref={heading} tabIndex={-1}>
        {copy.steps[step]}
      </h2>
      {(Object.keys(errors).length > 0 || outcome?.status === "error") && (
        <div
          ref={notice}
          tabIndex={-1}
          role="alert"
          className="auth-notice auth-notice-error"
        >
          {outcome?.status === "error" && <p>{copy.errors[outcome.code]}</p>}
          <ul>
            {Object.entries(errors).map(([key, message]) => (
              <li key={key}>
                <a href={`#shop-${key}`}>{message}</a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <form
        className="auth-form"
        aria-label="shop application"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (step < 4) {
            if (validate()) setStep(step + 1);
          } else void submit();
        }}
      >
        <fieldset
          disabled={pending || Boolean(uncertain)}
          className="shop-fields"
        >
          {step === 0 && (
            <>
              {field("name", copy.name, 100)}
              {field("slug", copy.slug, 100, copy.slugHint)}
              <div className="auth-field">
                <label htmlFor="shop-description">
                  {copy.descriptionLabel}
                </label>
                <textarea
                  id="shop-description"
                  value={draft.description}
                  maxLength={1000}
                  onChange={(e) => change("description", e.target.value)}
                  aria-invalid={Boolean(errors.description)}
                />
              </div>
            </>
          )}
          {step === 1 && (
            <fieldset
              id="shop-categories"
              className="shop-categories"
              aria-invalid={Boolean(errors.categories)}
            >
              <legend>{copy.categories}</legend>
              {categories.map((category) => (
                <label key={category}>
                  <input
                    type="checkbox"
                    checked={draft.categories.includes(category)}
                    onChange={(e) =>
                      change(
                        "categories",
                        e.target.checked
                          ? [...draft.categories, category]
                          : draft.categories.filter((c) => c !== category),
                      )
                    }
                  />
                  {copy.categoryLabels[category]}
                </label>
              ))}
            </fieldset>
          )}
          {step === 2 && (
            <>
              <div className="auth-field">
                <label htmlFor="shop-city_id">{copy.city}</label>
                <select
                  id="shop-city_id"
                  value={draft.city_id}
                  onChange={(e) => change("city_id", e.target.value)}
                  aria-invalid={Boolean(errors.city_id)}
                >
                  <option value="">{copy.chooseCity}</option>
                  {catalog.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="auth-field">
                <label htmlFor="shop-neighborhood_id">
                  {copy.neighborhood}
                </label>
                <select
                  id="shop-neighborhood_id"
                  value={draft.neighborhood_id}
                  onChange={(e) => change("neighborhood_id", e.target.value)}
                  disabled={!locality || !locality.neighborhoods.length}
                >
                  <option value="">{copy.noNeighborhood}</option>
                  {locality?.neighborhoods.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                    </option>
                  ))}
                </select>
              </div>
              {field("address_line", copy.address, 200)}
            </>
          )}
          {step === 3 && (
            <>
              {field("phone", copy.phone, 16, copy.phoneHint)}
              {field("email", copy.email, 254)}
            </>
          )}
          {step === 4 && (
            <>
              <p>{copy.review}</p>
              <dl className="shop-summary">
                <dt>{copy.name}</dt>
                <dd>{draft.name}</dd>
                <dt>{copy.reservedUrl}</dt>
                <dd>
                  /{locality?.city_slug}/{normalizeShopSlug(draft.slug)}
                </dd>
                <dt>{copy.categories}</dt>
                <dd>
                  {draft.categories
                    .map((c) => copy.categoryLabels[c])
                    .join(", ")}
                </dd>
                <dt>{copy.city}</dt>
                <dd>{locality?.name}</dd>
                <dt>{copy.neighborhood}</dt>
                <dd>
                  {locality?.neighborhoods.find(
                    (n) => n.id === draft.neighborhood_id,
                  )?.name ?? copy.noNeighborhood}
                </dd>
                {(["description", "address_line", "phone", "email"] as const)
                  .filter((key) => draft[key])
                  .map((key) => (
                    <div key={key}>
                      <dt>
                        {key === "description"
                          ? copy.descriptionLabel
                          : key === "address_line"
                            ? copy.address
                            : copy[key]}
                      </dt>
                      <dd>{draft[key]}</dd>
                    </div>
                  ))}
              </dl>
            </>
          )}
        </fieldset>
        <div className="shop-buttons">
          {step > 0 && (
            <button
              className="auth-button auth-button-secondary"
              type="button"
              disabled={pending || Boolean(uncertain)}
              onClick={() => setStep(step - 1)}
            >
              {copy.back}
            </button>
          )}
          <button className="auth-button" type="submit" disabled={pending}>
            {pending
              ? copy.working
              : step < 4
                ? copy.next
                : uncertain
                  ? copy.retry
                  : copy.submit}
          </button>
        </div>
      </form>
      <Link href="/dashboard" className="auth-text-link">
        {copy.applications}
      </Link>
    </div>
  );
}
