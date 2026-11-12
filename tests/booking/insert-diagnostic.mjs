import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { openFixtures } from "./database.mjs";

const functionName = "maw3ady_private.booking_insert_diagnostic_observe";
const triggerName = "booking_insert_diagnostic_observe";
const noticePrefix = "maw3ady_booking_insert_diagnostic:";
const maximumIterations = 12;

function errorRecord(error) {
  return {
    name: error.name,
    code: error.code ?? null,
    message: String(error.message).slice(0, 1500),
    where: typeof error.where === "string" ? error.where.slice(0, 12000) : null,
    routine: error.routine ?? null,
    position: error.position ?? null,
  };
}

// This is a diagnostic lane on the runner's already owned disposable target.
// SQL identities are fictional fixtures, not provider-issued session evidence.
// No original function, policy, grant, RLS flag or deadline is replaced. The
// observer runs immediately BEFORE INSERT, not at the subsequent policy clock;
// its extra SELECTs can affect timing and cannot establish acceptance.
export async function run({ connect, artifactDir }) {
  const f = await openFixtures({ connect });
  const { db } = f;
  const observations = [];
  const captureErrors = [];
  const cleanupErrors = [];
  let stage = "diagnostic catalog baseline";
  let baseline;
  let ownedFunction;
  let ownedTrigger;
  let active;
  let failure;
  let completedIterations = 0;
  let completedBookings = 0;
  let restored = false;
  let functionRemoved = null;
  let triggerRemoved = null;
  const write = (file, value) =>
    fs.writeFile(path.join(artifactDir, file), JSON.stringify(value, null, 2), {
      flag: "wx",
    });
  const progress = () =>
    fs.appendFile(
      path.join(artifactDir, "booking-insert-diagnostic-progress.jsonl"),
      `${JSON.stringify({ stage, active, completedIterations, completedBookings })}\n`,
    );
  const observe = (notice) => {
    if (!notice.message?.startsWith(noticePrefix)) return;
    if (observations.length >= maximumIterations * 3) {
      captureErrors.push("diagnostic_notice_count_exceeded");
      return;
    }
    if (notice.message.length > 16384) {
      captureErrors.push("diagnostic_notice_size_exceeded");
      return;
    }
    try {
      observations.push(JSON.parse(notice.message.slice(noticePrefix.length)));
    } catch {
      captureErrors.push("diagnostic_notice_json_invalid");
    }
  };
  db.on("notice", observe);

  async function catalogSnapshot() {
    const snapshot = {};
    for (const [key, sql] of Object.entries({
      schemas:
        "select oid,nspname,nspowner,nspacl::text from pg_namespace where nspname in ('public','maw3ady_private','auth') order by oid",
      relations:
        "select c.oid,n.nspname,c.relname,c.relowner,c.relkind,c.relacl::text,c.relrowsecurity,c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','maw3ady_private','auth') order by c.oid",
      columns:
        "select a.attrelid,a.attnum,a.attname,a.attacl::text from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','maw3ady_private','auth') and a.attnum>0 order by a.attrelid,a.attnum",
      functions:
        "select p.oid,n.nspname,p.proname,p.proowner,p.proacl::text,p.provolatile,p.prosecdef,p.proconfig,pg_get_functiondef(p.oid) definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','maw3ady_private','auth') and p.prokind in ('f','p') order by p.oid",
      policies:
        "select * from pg_policies where schemaname in ('public','maw3ady_private','auth') order by schemaname,tablename,policyname",
      triggers:
        "select t.oid,t.tgrelid,t.tgname,t.tgenabled,pg_get_triggerdef(t.oid) definition from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','maw3ady_private','auth') order by t.oid",
      roles:
        "select oid,rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication,rolbypassrls,rolconfig from pg_roles order by oid",
      memberships:
        "select * from pg_auth_members order by roleid,member,grantor",
      defaults: "select * from pg_default_acl order by oid",
    }))
      snapshot[key] = (await db.query(sql)).rows;
    return snapshot;
  }

  async function functionIdentity() {
    return (
      await db.query(
        "select p.oid,p.proowner,p.proacl::text,p.prosecdef,pg_get_functiondef(p.oid) definition from pg_proc p where p.oid=to_regprocedure($1)",
        [`${functionName}()`],
      )
    ).rows[0];
  }
  async function triggerIdentity() {
    return (
      await db.query(
        "select t.oid,t.tgrelid,t.tgfoid,t.tgenabled,pg_get_triggerdef(t.oid) definition from pg_trigger t where t.tgrelid='public.appointments'::regclass and t.tgname=$1",
        [triggerName],
      )
    ).rows[0];
  }
  async function dropOwnedTrigger() {
    if (!ownedTrigger) return;
    assert.deepEqual(
      await triggerIdentity(),
      ownedTrigger,
      "Diagnostic trigger ownership/definition changed; do not drop it",
    );
    await db.query(`drop trigger ${triggerName} on public.appointments`);
    ownedTrigger = undefined;
  }

  async function rawFailureFacts() {
    if (!active?.userId)
      return { qualification: "No customer fixture was established" };
    return {
      qualification:
        "Post-failure raw facts on the exact owned fictional IDs; not the failed INSERT snapshot or its policy clock. No credential, email address, contact or metadata projection.",
      active,
      rows: (
        await db.query(
          `with tick as materialized(select clock_timestamp() stamp)
          select tick.stamp::text observed_at,current_setting('TimeZone') timezone,
            s.created_at::text shop_created_at,s.status::text shop_status,s.deleted_at::text shop_deleted_at,
            b.trial_started_at::text trial_started_at,b.trial_ends_at::text trial_ends_at,b.status::text trial_status,
            b.trial_started_at=s.created_at exact_original_start,
            b.trial_ends_at=b.trial_started_at+interval '720 hours' exact_original_end,
            b.trial_started_at<=tick.stamp trial_started,b.trial_ends_at>tick.stamp trial_unexpired,
            (extract(epoch from(tick.stamp-b.trial_started_at))*1000000)::text since_trial_start_us,
            b.current_period_start is null and b.current_period_end is null and not b.cancel_at_period_end
              and b.cancelled_at is null and b.cancellation_reason is null and b.suspended_at is null
              and b.suspended_by is null and b.suspension_reason is null and b.grace_period_ends_at is null
              and not b.annual_refund_used and b.annual_refund_used_at is null trial_clean,
            p.is_published,c.id is not null customer_present,c.user_id=$2 customer_matches_actor,
            u.id is not null user_present,u.email_confirmed_at::text email_confirmed_at,
            u.deleted_at::text user_deleted_at,u.banned_until::text banned_until,u.is_anonymous,
            a.id is not null session_present,a.user_id=$2 session_matches_actor,a.not_after::text session_not_after,a.aal::text session_aal,
            exists(select 1 from public.platform_customer_blocks x where x.user_id=$2 and x.is_blocked) platform_blocked,
            exists(select 1 from public.shop_customer_blocks x where x.user_id=$2 and x.shop_id=$1 and x.is_blocked) shop_blocked
          from tick left join public.shops s on s.id=$1
          left join public.subscriptions b on b.shop_id=s.id
          left join public.shop_booking_publication p on p.shop_id=s.id
          left join public.customers c on c.id=$3
          left join auth.users u on u.id=$2 left join auth.sessions a on a.id=$4`,
          [
            active.shopId ?? null,
            active.userId,
            active.customerId ?? null,
            active.sessionId,
          ],
        )
      ).rows,
    };
  }

  try {
    assert.equal(await functionIdentity(), undefined, "Diagnostic name exists");
    assert.equal(
      await triggerIdentity(),
      undefined,
      "Diagnostic trigger exists",
    );
    baseline = await catalogSnapshot();
    await write("booking-insert-diagnostic-catalog-before.json", baseline);
    await write("booking-insert-diagnostic-plan.json", {
      diagnosticOnly: true,
      acceptance: false,
      maximumIterations,
      bookingsPerCustomer: 3,
      fixture: "Fresh customer and three fresh shop contexts per iteration",
      qualification:
        "Unchanged original functions/policies/deadlines. An additional invoker BEFORE INSERT observer can affect timing; observations precede the actual policy evaluation. No recurrence is not a diagnosis or an acceptance pass.",
    });

    stage = "install bounded disposable invoker observer";
    await progress();
    await db.query("begin");
    try {
      await db.query(`create function ${functionName}() returns trigger
        language plpgsql volatile security invoker set search_path='' as $$
        declare observation jsonb;
        begin
          if tg_nargs<>5 or new.customer_id::text is distinct from tg_argv[3]
            or not coalesce(new.shop_id::text=any(array[tg_argv[0],tg_argv[1],tg_argv[2]]),false) then return new;end if;
          with tick as materialized(select clock_timestamp() stamp)
          select jsonb_build_object(
            'iteration',tg_argv[4]::integer,'shop_id',new.shop_id,'customer_id',new.customer_id,
            'appointment_id',new.id,'current_user',current_user,'prepolicy_stamp',t.stamp::text,
            'statement_stamp',statement_timestamp()::text,'transaction_stamp',transaction_timestamp()::text,
            'appointment_created_at',new.created_at::text,'shop_created_at',s.created_at::text,
            'trial_started_at',b.trial_started_at::text,'trial_ends_at',b.trial_ends_at::text,'trial_status',b.status::text,
            'since_statement_us',(extract(epoch from(t.stamp-statement_timestamp()))*1000000)::text,
            'since_transaction_us',(extract(epoch from(t.stamp-transaction_timestamp()))*1000000)::text,
            'since_authorization_us',(extract(epoch from(t.stamp-new.created_at))*1000000)::text,
            'since_trial_start_us',(extract(epoch from(t.stamp-b.trial_started_at))*1000000)::text,
            'actor_matches',maw3ady_private.booking_actor(t.stamp)=new.created_by,
            'new_customer_allowed',maw3ady_private.booking_new_customer(new.shop_id,new.customer_id,new.created_by,t.stamp),
            'trial_allowed',maw3ady_private.booking_trial(new.shop_id,t.stamp),
            'shop_active',maw3ady_private.booking_shop_active(new.shop_id),
            'customer_eligible',maw3ady_private.booking_customer_eligible(new.customer_id,new.shop_id,t.stamp),
            'published',p.is_published,'customer_matches_actor',c.user_id=new.created_by,
            'version',new.version,'revision',new.current_revision,'status',new.status,
            'read_hint',left(current_setting('maw3ady.booking_read_shop',true),80),
            'jwt',jsonb_build_object(
              'sub',nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub',
              'session_id',nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session_id',
              'exp',nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'exp'))
          into observation from tick t
          left join public.shops s on s.id=new.shop_id
          left join public.subscriptions b on b.shop_id=new.shop_id
          left join public.shop_booking_publication p on p.shop_id=new.shop_id
          left join public.customers c on c.id=new.customer_id;
          raise notice '${noticePrefix}%',observation::text;
          return new;
        end $$`);
      await db.query(
        `revoke all on function ${functionName}() from public,anon,authenticated,service_role`,
      );
      // The creator owns this function and can bind its trigger. Trigger
      // execution needs no new caller grant; its body uses existing invoker
      // capabilities only (PostgreSQL 17 CREATE TRIGGER privilege contract).
      const installed = await functionIdentity();
      assert(installed && !installed.prosecdef);
      await db.query("commit");
      ownedFunction = installed;
    } catch (error) {
      await db.query("rollback");
      throw error;
    }

    stage = "fictional diagnostic owner and geography";
    await progress();
    const owner = await f.actor("Fictional Insert Diagnostic Owner");
    const otherOwner = await f.actor("Fictional Insert Diagnostic Other Owner");
    const admin = await f.actor("Fictional Insert Diagnostic Approval");
    const approver = {
      user: admin.id,
      id: (
        await db.query(
          "insert into public.admin_users(user_id,role) values($1,'owner') returning id",
          [admin.id],
        )
      ).rows[0].id,
    };
    const catalog = `fictional-insert-${randomUUID()}`;
    const city = randomUUID();
    await f.fixture(async () => {
      await db.query(
        "insert into public.geography_catalog_versions(id,source_description,active) values($1,'Fictional insert diagnostic',true)",
        [catalog],
      );
      await db.query(
        "insert into public.geography_localities(id,catalog_version,display_name,governorate,city_slug,active) values($1,$2,'Fictional Insert Town','beirut',$3,true)",
        [city, catalog, `fictional-insert-${randomUUID().slice(0, 8)}`],
      );
    });

    for (let iteration = 1; iteration <= maximumIterations; iteration += 1) {
      stage = "fresh diagnostic customer and three shops";
      active = { iteration };
      await progress();
      const customer = await f.actor(`Fictional Insert Customer ${iteration}`);
      active = { ...active, userId: customer.id, sessionId: customer.session };
      const profile = await f.rpc(
        customer,
        "customer_booking_profile_command",
        {
          request_id: randomUUID(),
          expected_version: null,
          full_name: customer.name,
          phone: "+96170000000",
        },
      );
      active.customerId = profile.customer_id;
      const shops = [];
      for (let index = 0; index < 3; index += 1)
        shops.push(
          await f.context(
            index === 2 ? otherOwner : owner,
            approver,
            city,
            catalog,
            `insert-${iteration}-${index}`,
          ),
        );
      const date = (
        await db.query(
          "select to_char((clock_timestamp() at time zone 'Asia/Beirut')::date+2,'YYYY-MM-DD') local_date",
        )
      ).rows[0].local_date;
      const proof = await f.cal.calendarProof(date);
      await dropOwnedTrigger();
      // Only generated UUIDs and a bounded ordinal enter DDL literals. Never
      // interpolate request text, claims or caller-supplied identifiers here.
      const triggerArguments = [
        ...shops.map((shop) => shop.shop),
        profile.customer_id,
      ];
      triggerArguments.forEach((id) =>
        assert.match(id, /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i),
      );
      await db.query("begin");
      try {
        await db.query(
          `create trigger ${triggerName} before insert on public.appointments for each row execute function ${functionName}(${[...triggerArguments, String(iteration)].map((value) => `'${value}'`).join(",")})`,
        );
        const installed = await triggerIdentity();
        assert(installed);
        await db.query("commit");
        ownedTrigger = installed;
      } catch (error) {
        await db.query("rollback");
        throw error;
      }

      for (let index = 0; index < shops.length; index += 1) {
        const shop = shops[index];
        active = { ...active, shopIndex: index + 1, shopId: shop.shop };
        stage = "diagnostic deposit configuration";
        await progress();
        await f.fixture(() =>
          db.query(
            "update public.service_booking_configuration set requires_deposit=true,deposit_amount_usd=10,payment_deadline_hours=12,payment_instructions='Fictional scoped-read payment' where service_id=$1",
            [shop.service],
          ),
        );
        stage = "diagnostic ordinary availability";
        await progress();
        const offered = await f.rpc(
          customer,
          "bookable_availability",
          {
            shop_id: shop.shop,
            service_id: shop.service,
            addon_ids: [shop.addon],
            staff_id: null,
            local_date: date,
          },
          proof,
        );
        assert(offered.slots.length, "Fresh diagnostic fixture offers a slot");
        stage = "diagnostic ordinary create with prepolicy observation";
        await progress();
        const beforeCount = observations.length;
        const booked = await f.rpc(
          customer,
          "booking_command",
          {
            operation: "create",
            request_id: randomUUID(),
            shop_id: shop.shop,
            service_id: shop.service,
            addon_ids: [shop.addon],
            staff_id: null,
            starts_at: offered.slots[0].starts_at,
            quote_fingerprint: offered.quote.fingerprint,
            customer_notes: "Fictional local acceptance",
          },
          proof,
        );
        assert.equal(booked.status, "pending_deposit");
        assert.deepEqual(captureErrors, [], "Diagnostic NOTICE capture failed");
        assert.equal(observations.length, beforeCount + 1);
        assert.equal(observations.at(-1).shop_id, shop.shop);
        assert.equal(observations.at(-1).customer_id, profile.customer_id);
        completedBookings += 1;
      }
      completedIterations += 1;
      await write(`booking-insert-diagnostic-iteration-${iteration}.json`, {
        diagnosticOnly: true,
        acceptance: false,
        iteration,
        observations: observations.slice(-3),
      });
      await dropOwnedTrigger();
    }
  } catch (error) {
    failure = error;
    try {
      await write("booking-insert-diagnostic-first-failure.json", {
        diagnosticOnly: true,
        acceptance: false,
        stage,
        active,
        completedIterations,
        completedBookings,
        error: errorRecord(error),
        qualification:
          "Original first unexpected failure retained; the command was not retried. Instrumentation may affect timing. Prepolicy and postfailure observations are separate from the failed policy snapshot.",
      });
    } catch (recordError) {
      cleanupErrors.push({
        phase: "preserve first failure",
        ...errorRecord(recordError),
      });
    }
    try {
      await db.query("rollback");
      await write(
        "booking-insert-diagnostic-postfailure-facts.json",
        await rawFailureFacts(),
      );
    } catch (diagnosticError) {
      cleanupErrors.push({
        phase: "postfailure facts",
        ...errorRecord(diagnosticError),
      });
    }
  } finally {
    try {
      await db.query("rollback");
      await dropOwnedTrigger();
      if (ownedFunction) {
        assert.deepEqual(
          await functionIdentity(),
          ownedFunction,
          "Diagnostic function ownership/definition changed; do not drop it",
        );
        await db.query(`drop function ${functionName}()`);
        ownedFunction = undefined;
      }
      if (baseline) {
        const after = await catalogSnapshot();
        await write("booking-insert-diagnostic-catalog-after.json", after);
        assert.deepEqual(
          after,
          baseline,
          "Original diagnostic catalog not restored",
        );
        restored = true;
      }
    } catch (cleanupError) {
      cleanupErrors.push({
        phase: "catalog restoration",
        ...errorRecord(cleanupError),
      });
      failure ??= cleanupError;
    }
    // A local ownership variable cannot prove absence after a lost response.
    // Check both names independently; unavailable checks remain explicitly
    // unknown and never authorize dropping an object of unverified ownership.
    for (const [kind, inspect] of [
      ["function", functionIdentity],
      ["trigger", triggerIdentity],
    ]) {
      try {
        const absent = (await inspect()) === undefined;
        if (kind === "function") functionRemoved = absent;
        else triggerRemoved = absent;
        assert(absent, `Diagnostic ${kind} absence was not proved`);
      } catch (cleanupError) {
        cleanupErrors.push({
          phase: `diagnostic ${kind} absence`,
          ...errorRecord(cleanupError),
        });
        failure ??= cleanupError;
      }
    }
    try {
      await write("booking-insert-diagnostic-observations.json", {
        diagnosticOnly: true,
        acceptance: false,
        qualification:
          "BEFORE INSERT observations use a single materialized clock per observation. They precede the actual INSERT policy evaluation and may change timing; no causal inference or acceptance claim follows from a nonrecurrence.",
        observations,
        captureErrors,
      });
      await write("booking-insert-diagnostic-cleanup.json", {
        catalogRestored: restored,
        diagnosticFunctionRemoved: functionRemoved,
        diagnosticTriggerRemoved: triggerRemoved,
        errors: cleanupErrors,
      });
    } catch (recordError) {
      failure ??= recordError;
    }
    db.off("notice", observe);
    await f.close();
  }
  if (failure) {
    failure.diagnosticCleanupErrors = cleanupErrors;
    throw failure;
  }
  assert(restored, "Diagnostic catalog restoration was not proved");
  const result = {
    diagnosticOnly: true,
    acceptance: false,
    outcome: "no_recurrence_observed",
    completedIterations,
    completedBookings,
    observations: observations.length,
    catalogRestored: restored,
    qualification:
      "Bounded instrumented diagnostic only. No recurrence does not explain prior failures or satisfy booking acceptance.",
  };
  await write("booking-insert-diagnostic-result.json", result);
  return result;
}
