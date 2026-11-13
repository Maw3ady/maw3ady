import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// Stateful, socket-free boundary double for the REAL coordinator and fixture
// helpers. This checks wiring/dependencies, not PostgreSQL/Auth implementation.
// Unknown SQL/HTTP fails closed. Downstream fixture helpers, the managed lane and
// business assertions run unchanged. Independent gates/scheduler use the
// coordinator test's stage doubles; these are not migration/provider proofs.
export function fixtureBackend(stages, { failCatalog = false } = {}) {
  const events = [],
    actors = new Map(),
    sessions = new Map(),
    staff = new Map();
  const resources = new Map(),
    addons = new Map(),
    connections = [];
  let catalog = null,
    shop,
    service,
    approved = false,
    serviceActive = false;
  let hours = false,
    profile = false,
    configured = false,
    published = false;
  let lock = false,
    fault = false,
    reads = 0,
    mutations = 0;
  const unavailable = () =>
    Response.json(
      {
        code: "PT503",
        message: "temporarily_unavailable",
        details: null,
        hint: null,
      },
      { status: 503 },
    );
  const requireReady = () => {
    assert(
      catalog?.localities.has(shop.city),
      "committed active locality required",
    );
    assert(
      approved && serviceActive && hours && profile && configured && published,
    );
    assert.equal(staff.size, 2);
    assert([...staff.values()].every((p) => p.active && p.hours && p.online));
    assert.equal(resources.size, 2);
    assert([...resources.values()].every(Boolean));
    assert.equal(addons.size, 1);
    assert([...addons.values()].every(Boolean));
  };
  const token = (actor, aal = actor.aal ?? "aal1") => {
    actor.aal = aal;
    const iat = Math.floor(Date.now() / 1000);
    const claims = {
      sub: actor.id,
      session_id: actor.id,
      aal,
      iat,
      exp: iat + 120,
      amr: [
        { method: "password" },
        ...(aal === "aal2" ? [{ method: "totp" }] : []),
      ],
    };
    const refresh = "inert-refresh-" + actor.id;
    sessions.set(refresh, actor);
    return {
      access_token:
        "inert." +
        Buffer.from(JSON.stringify(claims)).toString("base64url") +
        ".inert",
      refresh_token: refresh,
    };
  };
  function makeClient() {
    let tx;
    const client = {
      closed: false,
      on() {},
      async connect() {},
      async query(input, args = []) {
        const sql = typeof input === "string" ? input : input.text;
        const rows = (value) => ({ rows: value });
        if (sql === "select inert") return rows([]);
        if (sql === "begin") {
          assert(!tx);
          tx = {};
          return rows([]);
        }
        if (sql === "commit") {
          assert(tx);
          if (tx.catalog) {
            assert(tx.catalog.neighborhoods);
            catalog = tx.catalog;
            events.push("catalog_committed");
          }
          if (tx.fault) fault = true;
          tx = undefined;
          return rows([]);
        }
        if (sql === "rollback") {
          tx = undefined;
          lock = false;
          events.push("rollback");
          return rows([]);
        }
        if (sql.startsWith("insert into public.geography_catalog_versions")) {
          assert.deepEqual(
            stages,
            ["reconstruct21_and_types", "privileges", "readiness"],
            "independent checks must finish before first fixture write",
          );
          assert(
            tx && !catalog && !tx.catalog,
            "fresh-only catalog, no adoption",
          );
          tx.catalog = { localities: new Set() };
          events.push("catalog_version");
          return rows([]);
        }
        if (sql.startsWith("insert into public.geography_localities")) {
          assert(tx?.catalog, "catalog version must precede localities");
          if (failCatalog)
            throw Object.assign(new Error("inert catalog failure"), {
              code: "23503",
            });
          args.forEach((id) => tx.catalog.localities.add(id));
          events.push("catalog_localities");
          return rows([]);
        }
        if (sql.startsWith("insert into public.geography_neighborhoods")) {
          assert(
            tx?.catalog.localities.has(args[1]),
            "locality must precede neighborhoods",
          );
          tx.catalog.neighborhoods = true;
          events.push("catalog_neighborhoods");
          return rows([]);
        }
        if (sql.startsWith("select count(*)::int n from public.admin_users"))
          return rows([{ n: 0 }]);
        if (sql.startsWith("insert into public.admin_users")) {
          assert(actors.has(args[0]));
          actors.get(args[0]).admin = true;
          return rows([]);
        }
        if (sql.startsWith("update public.admin_users set role=")) {
          assert(actors.get(args[0])?.admin);
          return rows([]);
        }
        if (sql.startsWith("select extract(epoch from clock_timestamp())"))
          return rows([{ seconds: Date.now() / 1000 }]);
        if (sql.startsWith("select city_slug,slug from public.shops")) {
          assert.equal(args[0], shop.id);
          return rows([{ city_slug: "fictional-cedar", slug: shop.slug }]);
        }
        if (
          sql.startsWith("select proname,") ||
          sql.startsWith("select rolname,")
        ) {
          requireReady();
          events.push("configured_deadlines");
          return rows([]);
        }
        if (sql === "lock table public.services in access exclusive mode") {
          requireReady();
          assert(tx);
          lock = true;
          events.push("read_lock");
          return rows([]);
        }
        if (sql === "select pg_backend_pid() pid") return rows([{ pid: 42 }]);
        if (sql.includes("$1=any(pg_blocking_pids(pid))"))
          return rows([{ value: lock }]);
        if (sql.startsWith("select to_jsonb(t) value from ")) {
          requireReady();
          assert.equal(reads, 2);
          events.push("mutation_pre_state");
          return rows([]);
        }
        if (sql === "set statement_timeout='1s'") return rows([]);
        if (
          sql.startsWith(
            "create function maw3ady_private.booking_acceptance_delay",
          )
        ) {
          requireReady();
          assert(tx);
          assert.equal(reads, 2);
          return rows([]);
        }
        if (sql.startsWith("create trigger booking_acceptance_delay")) {
          assert(tx);
          tx.fault = true;
          events.push("fault_prepared");
          return rows([]);
        }
        if (sql.startsWith("select pid,state,wait_event_type")) return rows([]);
        assert.fail("Unexpected inert fixture SQL");
      },
      async end() {
        assert(!tx, "transaction must settle before connection closes");
        client.closed = true;
      },
    };
    connections.push(client);
    return client;
  }
  async function transport(route, init) {
    assert.equal(init.method, "POST");
    const body = JSON.parse(init.body);
    events.push(route.split("?")[0]);
    const respond = (data) => Response.json(data);
    if (route === "/auth/v1/admin/users") {
      const actor = { id: randomUUID(), email: body.email };
      actors.set(actor.id, actor);
      return respond({
        ...actor,
        email_confirmed_at: new Date().toISOString(),
      });
    }
    if (route === "/auth/v1/token?grant_type=password") {
      const actor = [...actors.values()].find((a) => a.email === body.email);
      assert(actor);
      return respond(token(actor));
    }
    if (route === "/auth/v1/token?grant_type=refresh_token") {
      const actor = sessions.get(body.refresh_token);
      assert(actor);
      return respond(token(actor));
    }
    const authorization = new Headers(init.headers).get("authorization");
    const actor = authorization
      ? actors.get(
          JSON.parse(Buffer.from(authorization.split(".")[1], "base64url")).sub,
        )
      : null;
    if (route === "/auth/v1/factors") {
      assert(actor?.admin);
      return respond({
        id: randomUUID(),
        totp: { secret: "JBSWY3DPEHPK3PXP" },
      });
    }
    if (/^\/auth\/v1\/factors\/[a-f0-9-]+\/challenge$/.test(route))
      return respond({ id: randomUUID() });
    if (/^\/auth\/v1\/factors\/[a-f0-9-]+\/verify$/.test(route))
      return respond(token(actor, "aal2"));
    const name = route.replace("/rest/v1/rpc/", ""),
      input = body.input ?? body;
    switch (name) {
      case "submit_shop_application":
        // Mirrors the documented lookup boundary, not the live failure branch.
        // Crucially this reads COMMITTED state, not an optimistic stage marker.
        if (!catalog?.localities.has(body.application.city_id))
          return unavailable();
        assert(actor);
        assert.deepEqual(body.application.categories, ["barber"]);
        shop = {
          id: randomUUID(),
          city: body.application.city_id,
          slug: body.application.slug,
        };
        return respond({ shop_id: shop.id });
      case "admin_shop_application_detail":
        assert(shop && actor?.aal === "aal2");
        return respond({ review_token: "inert-review" });
      case "decide_shop_application":
        assert(shop && actor?.aal === "aal2");
        approved = true;
        return respond({});
      case "admin_landing":
        assert.equal(actor?.aal, "aal2");
        return respond({});
      case "create_owner_service":
        assert(approved);
        assert.equal(body.fields.category, "barber");
        service = randomUUID();
        return respond({ service_id: service });
      case "change_owner_service":
        assert.equal(body.service_id, service);
        serviceActive = body.change.is_active;
        return respond({});
      case "create_owner_staff": {
        assert(serviceActive);
        assert.deepEqual(body.service_ids, [service]);
        const id = randomUUID();
        staff.set(id, {});
        return respond({ staff_id: id });
      }
      case "change_owner_staff":
        assert(staff.has(body.staff_id));
        staff.get(body.staff_id).active = body.change.is_active;
        return respond({});
      case "replace_owner_shop_hours":
        assert(approved);
        assert.equal(body.days.length, 7);
        hours = true;
        return respond({});
      case "mutate_owner_staff_schedule":
        assert(hours);
        assert.equal(input.days.length, 7);
        assert(staff.get(input.staff_id)?.active);
        staff.get(input.staff_id).hours = true;
        return respond({});
      case "customer_booking_profile_command":
        assert(actor && !actor.admin);
        profile = true;
        return respond({});
      case "owner_booking_settings":
        if (input.section === "services")
          return respond({ service: { configuration: { version: 0 } } });
        if (input.section === "staff")
          return respond({
            items: [...staff].map(([id, p]) => ({
              entity_id: id,
              version: 0,
              is_bookable_online: !!p.online,
            })),
          });
        assert.equal(input.section, "shop");
        return respond({
          publication: { is_published: published, version: 0 },
        });
      case "mutate_owner_booking_catalog": {
        const { operation, target_id: id, fields } = input;
        if (operation === "create_resource" || operation === "create_addon") {
          const entities = operation === "create_resource" ? resources : addons,
            id = randomUUID();
          entities.set(id, false);
          return respond({ entity_id: id, version: 1 });
        }
        if (
          operation === "set_resource_active" ||
          operation === "set_addon_active"
        ) {
          const entities =
            operation === "set_resource_active" ? resources : addons;
          assert(entities.has(id));
          entities.set(id, fields.is_active);
          return respond({});
        }
        if (operation === "configure_service") {
          assert.equal(id, service);
          assert.equal(resources.size, 2);
          assert([...resources.values()].every(Boolean));
          assert.deepEqual(fields.requirements, [
            { resource_type: "equipment", quantity: 2 },
          ]);
          assert.deepEqual(fields.addon_ids, [...addons.keys()]);
          assert([...addons.values()].every(Boolean));
          configured =
            fields.is_bookable_online &&
            fields.requirements_configured &&
            fields.addons_configured;
          return respond({});
        }
        if (operation === "set_staff_online") {
          assert(staff.get(id)?.hours);
          staff.get(id).online = fields.is_bookable_online;
          return respond({});
        }
        assert.equal(operation, "set_shop_publication");
        assert(configured && catalog);
        published = fields.is_published;
        return respond({});
      }
      case "bookable_availability":
        requireReady();
        assert.equal(input.shop_id, shop.id);
        assert.equal(input.service_id, service);
        assert.deepEqual(input.addon_ids, [...addons.keys()]);
        assert(new Headers(init.headers).has("X-Maw3ady-Calendar"));
        reads++;
        if (lock) return unavailable();
        assert.equal(reads, 2);
        return respond({
          slots: [{ starts_at: input.local_date + "T08:00:00Z" }],
          quote: { fingerprint: "inert-quote" },
        });
      case "booking_command":
        requireReady();
        assert(fault && !lock);
        assert.equal(reads, 2);
        assert.equal(input.quote_fingerprint, "inert-quote");
        assert.equal(++mutations, 1);
        return unavailable();
      default:
        assert.fail("Unexpected inert fixture HTTP route");
    }
  }
  return {
    makeClient,
    transport,
    events,
    connections,
    snapshot: () => ({
      catalogCommitted: !!catalog,
      accounts: actors.size,
      reads,
      mutations,
      fault,
    }),
  };
}
