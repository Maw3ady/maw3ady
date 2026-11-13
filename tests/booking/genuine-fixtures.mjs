import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setup as availabilitySetup } from "../availability/fixtures.mjs";
import { week } from "../availability/vectors.mjs";
import { ok } from "../services/api.mjs";
import { observedJson } from "../http/observed-json.mjs";

export function fixtureActorRefresher(f, evidence = []) {
  const inflight = new WeakMap();
  const claims = (session) =>
    JSON.parse(Buffer.from(session.access_token.split(".")[1], "base64url"));
  const methods = (claim) =>
    [...new Set((claim.amr ?? []).map((item) => item.method))].sort();
  return async function refreshActor(actor, { force = false } = {}) {
    if (inflight.has(actor)) return inflight.get(actor);
    const prior = claims(actor.session);
    assert(
      Number.isFinite(prior.exp),
      "fixture provider token has a finite expiry",
    );
    if (!force && prior.exp * 1000 >= Date.now() + 30000) return actor.session;
    const pending = (async () => {
      // A password relogin would replace the session and silently drop AAL2.
      // Only the provider's own refresh path may renew fixture credentials; a
      // revoked/downgraded session must fail instead of acquiring new authority.
      const next = f.remember(
        ok(
          await f.request("/auth/v1/token?grant_type=refresh_token", {
            body: { refresh_token: actor.session.refresh_token },
          }),
          "genuine fixture session refresh",
        ),
      );
      const current = claims(next);
      assert(current.sub === prior.sub, "fixture refresh preserves subject");
      assert(
        current.session_id === prior.session_id,
        "fixture refresh preserves session",
      );
      assert.equal(current.aal, prior.aal, "fixture refresh preserves AAL");
      assert.deepEqual(
        methods(current),
        methods(prior),
        "fixture refresh preserves provider AMR methods",
      );
      actor.session = next;
      evidence.push({
        forced: force,
        aal: current.aal,
        amr: methods(current),
        same_session: true,
      });
      return next;
    })();
    inflight.set(actor, pending);
    try {
      return await pending;
    } finally {
      inflight.delete(actor);
    }
  };
}

/** Only the guarded disposable harness injects options; every product mutation uses a real owner/customer bearer. */
export async function setupGenuine(
  options,
  { configured = true, customerProfile = true, deposit = false } = {},
) {
  const g = await availabilitySetup(options);
  try {
    const { f, owner, context: c, cal } = g;
    const refreshEvidence = [],
      refreshActor = fixtureActorRefresher(f, refreshEvidence);
    // Every genuine lane proves that an actual provider refresh retains the
    // fixture reviewer's TOTP AAL2 before later long-running tests depend on it.
    await refreshActor(g.reviewer, { force: true });
    ok(
      await f.rpc(g.reviewer.session, "admin_landing"),
      "refreshed genuine AAL2 reviewer",
    );
    await refreshActor(owner);
    const customer = await f.account();
    const today = cal.previewToday(new Date());
    const day = (delta) => {
      const value = new Date(`${today}T00:00:00Z`);
      value.setUTCDate(value.getUTCDate() + delta);
      return value.toISOString().slice(0, 10);
    };
    const days = Object.fromEntries(
      Array.from({ length: 7 }, (_, weekday) => [
        weekday,
        [["09:00", "18:00"]],
      ]),
    );
    ok(
      await f.rpc(owner.session, "replace_owner_shop_hours", {
        request_id: randomUUID(),
        shop_id: c.shop.id,
        expected_version: 0,
        days: week(days),
      }),
      "genuine shop hours",
    );
    for (const staff of c.staff)
      ok(
        await f.rpc(owner.session, "mutate_owner_staff_schedule", {
          input: {
            request_id: randomUUID(),
            shop_id: c.shop.id,
            staff_id: staff,
            operation: "replace_week",
            expected_version: 0,
            days: week(days, true),
          },
        }),
        "genuine staff hours",
      );
    if (customerProfile)
      ok(
        await f.rpc(customer.session, "customer_booking_profile_command", {
          input: {
            request_id: randomUUID(),
            expected_version: null,
            full_name: "Fictional Booking Customer",
            phone: "+96170000000",
          },
        }),
        "genuine customer profile",
      );
    const shop = (
      await f.db.query("select city_slug,slug from public.shops where id=$1", [
        c.shop.id,
      ])
    ).rows[0];
    assert(shop?.city_slug && shop?.slug, "fictional approved shop route");
    const catalog = async (operation, fields = {}) => {
      await refreshActor(owner);
      return ok(
        await f.rpc(owner.session, "mutate_owner_booking_catalog", {
          input: {
            request_id: randomUUID(),
            shop_id: c.shop.id,
            operation,
            ...fields,
          },
        }),
        `genuine catalog ${operation}`,
      );
    };
    const settings = async (section = "shop", service = null) => {
      await refreshActor(owner);
      return ok(
        await f.rpc(owner.session, "owner_booking_settings", {
          input: { shop_id: c.shop.id, section, service_id: service },
        }),
        "genuine owner settings",
      );
    };
    const resources = [],
      addonIds = [];
    const configure = async ({ requiredDeposit = deposit } = {}) => {
      if (!resources.length)
        for (let index = 0; index < 2; index++) {
          const resource = await catalog("create_resource", {
            fields: {
              name: `Fictional equipment ${index + 1}`,
              description: null,
              display_order: index,
              resource_type: "equipment",
            },
          });
          await catalog("set_resource_active", {
            target_id: resource.entity_id,
            expected_version: resource.version,
            fields: { is_active: true },
          });
          resources.push(resource.entity_id);
        }
      if (!addonIds.length) {
        const addon = await catalog("create_addon", {
          fields: {
            name: "Fictional finishing extra",
            description: "Fictional additional treatment",
            display_order: 0,
            price_usd: "7.50",
            duration_minutes: 15,
          },
        });
        await catalog("set_addon_active", {
          target_id: addon.entity_id,
          expected_version: addon.version,
          fields: { is_active: true },
        });
        addonIds.push(addon.entity_id);
      }
      const current = await settings("services", c.service);
      const config = current.service?.configuration;
      await catalog("configure_service", {
        target_id: c.service,
        expected_version: config?.version ?? 0,
        fields: {
          is_bookable_online: true,
          requirements_configured: true,
          addons_configured: true,
          requirements: [{ resource_type: "equipment", quantity: 2 }],
          addon_ids: addonIds,
          requires_deposit: requiredDeposit,
          deposit_amount_usd: requiredDeposit ? "5.00" : null,
          payment_deadline_hours: requiredDeposit ? 12 : null,
          payment_instructions: requiredDeposit
            ? "Fictional offline payment instructions for local acceptance."
            : null,
          deposit_refundable: true,
          deposit_refund_deadline_hours: 24,
        },
      });
      const people = await settings("staff");
      for (const person of people.items)
        if (c.staff.includes(person.entity_id) && !person.is_bookable_online)
          await catalog("set_staff_online", {
            target_id: person.entity_id,
            expected_version: person.version,
            fields: { is_bookable_online: true },
          });
      const publication = (await settings()).publication;
      if (!publication.is_published)
        await catalog("set_shop_publication", {
          expected_version: publication.version,
          fields: {
            is_published: true,
            public_description:
              "Fictional personal-care studio for local booking acceptance.",
          },
        });
    };
    // Direct RPC tests need the exact same calendar proof header as the app.
    const call = async (
      actor,
      name,
      input,
      localDate,
      { refreshSession = true } = {},
    ) => {
      if (actor && refreshSession) await refreshActor(actor);
      const init = {
        method: "POST",
        headers: {
          apikey: options.anonKey,
          ...(actor?.session?.access_token || !options.hostedTarget
            ? {
                Authorization: `Bearer ${actor?.session?.access_token ?? options.anonKey}`,
              }
            : {}),
          "Content-Type": "application/json",
          ...(localDate
            ? { "X-Maw3ady-Calendar": await cal.calendarProof(localDate) }
            : {}),
        },
        body: JSON.stringify(input === undefined ? {} : { input }),
        redirect: "error",
        signal: AbortSignal.timeout(30000),
      };
      return observedJson(
        () => fetch(`${options.apiUrl}/rest/v1/rpc/${name}`, init),
        {
          signal: init.signal,
          observe: (observation) =>
            f.events.push({
              method: "POST",
              path: `/rest/v1/rpc/${name}`,
              ...observation,
            }),
        },
      );
    };
    Object.assign(g, {
      customer,
      today,
      day,
      catalog,
      settings,
      configure,
      call,
      refreshActor,
      refreshEvidence,
      context: {
        ...c,
        citySlug: shop.city_slug,
        shopSlug: shop.slug,
        resources,
        addonIds,
        date: day(4),
      },
    });
    if (configured) await configure();
    return g;
  } catch (error) {
    await g.f.db.end();
    options.assertCleanDiagnostics(g.f.secrets);
    throw error;
  }
}
