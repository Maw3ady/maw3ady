"use client";
import { useState } from "react";
import Link from "next/link";
import { staffOptionsAction } from "@/lib/owner-staff/actions";
import type {
  StaffContext,
  StaffDetail,
  StaffOptions,
} from "@/lib/owner-staff/policy";
import { staffCopy as copy } from "@/lib/i18n/owner-staff";
import { useStaffMutation } from "./use-staff-mutation";

export function StaffForm({
  context,
  staff,
  options,
  csrfToken,
}: {
  context: StaffContext;
  staff?: StaffDetail;
  options: StaffOptions | null;
  csrfToken: string;
}) {
  const mutation = useStaffMutation(csrfToken);
  const [selected, setSelected] = useState(
    () => staff?.assignments.map((s) => s.service_id) ?? [],
  );
  const [choices, setChoices] = useState(options?.items ?? []);
  const [cursor, setCursor] = useState(options?.next_cursor ?? null);
  const [loaded, setLoaded] = useState(options !== null);
  const [loading, setLoading] = useState(false);
  const [optionsFailed, setOptionsFailed] = useState(options === null);
  const [confirmed, setConfirmed] = useState(false);
  const canWrite = context.access.can_write && !staff?.archived_at;
  const disabled =
    !mutation.ready || !canWrite || mutation.busy || !!mutation.frozen;
  async function more() {
    if (loading) return;
    setLoading(true);
    const form = new FormData();
    form.set("csrfToken", csrfToken);
    form.set("payload", JSON.stringify({ shop_id: context.shop_id, cursor }));
    let next: StaffOptions | null = null;
    try {
      next = await staffOptionsAction(form);
    } catch {
      /* Retain selection and cursor. */
    }
    if (next) {
      setChoices((old) => [
        ...new Map(
          [...old, ...next.items].map((s) => [s.service_id, s]),
        ).values(),
      ]);
      setCursor(next.next_cursor);
      setLoaded(true);
    }
    setOptionsFailed(!next);
    setLoading(false);
  }
  const assigned = staff?.assignments ?? [];
  const entries = [
    ...new Map([
      ...assigned.map(
        (s) =>
          [
            s.service_id,
            {
              id: s.service_id,
              name: s.service_name,
              active: s.service_is_active,
              archived: !!s.service_archived_at,
            },
          ] as const,
      ),
      ...choices.map(
        (s) =>
          [
            s.service_id,
            {
              id: s.service_id,
              name: s.name,
              active: s.is_active,
              archived: false,
            },
          ] as const,
      ),
    ]).values(),
  ];
  function lifecycle(operation: "archive" | "set_active") {
    if (!staff || disabled || (operation === "archive" && !confirmed)) return;
    if (mutation.dirty && !window.confirm(copy.dirty)) return;
    void mutation.send({
      kind: "change",
      request_id: crypto.randomUUID(),
      shop_id: context.shop_id,
      staff_id: staff.staff_id,
      expected_version: staff.version,
      change:
        operation === "archive"
          ? { operation }
          : { operation, is_active: !staff.is_active },
    });
  }
  return (
    <section className="account-card staff-editor">
      <h2>{staff ? (canWrite ? copy.edit : copy.readOnly) : copy.create}</h2>
      {!staff && <p>{copy.newInactive}</p>}
      {staff?.archived_at && <p>{copy.archivedNotice}</p>}
      {staff && !staff.assignments.some((s) => s.catalog_eligible) && (
        <p>{copy.noEligible}</p>
      )}
      <form
        className="auth-form"
        onChange={() => mutation.setDirty(true)}
        onSubmit={(event) => {
          event.preventDefault();
          if (disabled) return;
          const form = new FormData(event.currentTarget);
          const fields = {
            name: form.get("name"),
            display_order: Number(form.get("display_order")),
          };
          void mutation.send(
            staff
              ? {
                  kind: "change",
                  request_id: crypto.randomUUID(),
                  shop_id: context.shop_id,
                  staff_id: staff.staff_id,
                  expected_version: staff.version,
                  change: {
                    operation: "update",
                    fields,
                    service_ids: selected,
                  },
                }
              : {
                  kind: "create",
                  request_id: crypto.randomUUID(),
                  shop_id: context.shop_id,
                  fields,
                  service_ids: selected,
                },
          );
        }}
      >
        <fieldset disabled={disabled} className="service-fields">
          <div className="auth-field">
            <label htmlFor="staff-name">{copy.name}</label>
            <input
              id="staff-name"
              name="name"
              required
              defaultValue={staff?.name ?? ""}
            />
          </div>
          <div className="auth-field">
            <label htmlFor="staff-order">{copy.order}</label>
            <input
              id="staff-order"
              name="display_order"
              type="number"
              min={0}
              max={9999}
              step={1}
              required
              defaultValue={staff?.display_order ?? 0}
            />
          </div>
          <fieldset
            className="service-fields"
            aria-describedby="staff-assignment-help"
          >
            <legend>
              {copy.assignments} ({selected.length}/100)
            </legend>
            <p id="staff-assignment-help">{copy.assignmentsHelp}</p>
            {!entries.length && <p>{copy.noAssignments}</p>}
            {entries.map((s) => (
              <label className="service-confirm" key={s.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(s.id)}
                  disabled={!selected.includes(s.id) && selected.length >= 100}
                  onChange={(event) =>
                    setSelected((old) =>
                      event.target.checked
                        ? [...old, s.id]
                        : old.filter((id) => id !== s.id),
                    )
                  }
                />
                <span>
                  {s.name} ·{" "}
                  {s.archived
                    ? copy.archived
                    : s.active
                      ? copy.active
                      : copy.inactive}
                  {s.archived && <small> — {copy.retainedArchived}</small>}
                  {assigned.find((a) => a.service_id === s.id) && (
                    <small>
                      {" "}
                      —{" "}
                      {assigned.find((a) => a.service_id === s.id)
                        ?.catalog_eligible
                        ? copy.eligible
                        : copy.ineligible}
                    </small>
                  )}
                </span>
              </label>
            ))}
          </fieldset>
          {canWrite && (
            <button type="submit" className="auth-button">
              {mutation.busy ? copy.pending : staff ? copy.save : copy.create}
            </button>
          )}
        </fieldset>
      </form>
      {(cursor || !loaded) && (
        <button
          type="button"
          className="auth-text-link"
          disabled={loading || mutation.busy || !!mutation.frozen}
          onClick={() => void more()}
        >
          {copy.moreOptions}
        </button>
      )}
      {optionsFailed && <p role="alert">{copy.optionsFailed}</p>}
      {staff && canWrite && (
        <fieldset
          className="service-fields service-lifecycle"
          disabled={disabled}
        >
          <legend>{staff.is_active ? copy.active : copy.inactive}</legend>
          <button
            type="button"
            className="auth-button"
            onClick={() => lifecycle("set_active")}
          >
            {staff.is_active ? copy.deactivate : copy.activate}
          </button>
          <label className="service-confirm">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            {copy.archiveConfirm}
          </label>
          <button
            type="button"
            className="auth-button"
            disabled={!confirmed}
            onClick={() => lifecycle("archive")}
          >
            {copy.archive}
          </button>
        </fieldset>
      )}
      {mutation.feedback}
      <nav className="shop-links">
        <Link href={`/dashboard/staff?shop=${context.shop_id}`}>
          {copy.catalog}
        </Link>
      </nav>
    </section>
  );
}
