// Read-only observations for fictional SQL race fixtures. These samples never
// replace the command's private authorization stamp or change a booking rule.
export function sqlError(error) {
  return Object.fromEntries(
    ["name", "code", "message", "where", "detail", "hint"].map((key) => [
      key,
      typeof error?.[key] === "string"
        ? error[key].slice(0, key === "where" ? 12000 : 2000)
        : null,
    ]),
  );
}

function hostPoint() {
  return {
    utc: new Date().toISOString(),
    monotonic_ns: process.hrtime.bigint(),
  };
}

function bracket(start) {
  const end = hostPoint();
  return {
    started_at: start.utc,
    ended_at: end.utc,
    started_monotonic_ns: start.monotonic_ns.toString(),
    ended_monotonic_ns: end.monotonic_ns.toString(),
    elapsed_ns: (end.monotonic_ns - start.monotonic_ns).toString(),
  };
}

const factsSql = `with point as materialized (
  select clock_timestamp() clock_stamp,statement_timestamp() statement_stamp,transaction_timestamp() transaction_stamp
), facts as (
  select point.*,s.id shop_id,s.created_at shop_created_at,s.xmin::text shop_xmin,
    b.id subscription_id,b.xmin::text subscription_xmin,b.status::text status,
    b.trial_started_at,b.trial_ends_at,b.current_period_start,b.current_period_end,
    b.cancel_at_period_end,b.cancelled_at,b.cancellation_reason,b.suspended_at,
    b.suspended_by,b.suspension_reason,b.grace_period_ends_at,b.annual_refund_used,b.annual_refund_used_at,
    b.current_period_start is null and b.current_period_end is null and not b.cancel_at_period_end
      and b.cancelled_at is null and b.cancellation_reason is null and b.suspended_at is null
      and b.suspended_by is null and b.suspension_reason is null and b.grace_period_ends_at is null
      and not b.annual_refund_used and b.annual_refund_used_at is null clean
  from point left join public.shops s on s.id=$1 left join public.subscriptions b on b.shop_id=s.id
)
select jsonb_build_object(
  'backend_pid',pg_backend_pid(),'current_role',current_user,'session_role',session_user,
  'scope_hint',case when nullif(current_setting('maw3ady.booking_read_shop',true),'') is null then 'absent_or_empty'
    when current_setting('maw3ady.booking_read_shop',true) ~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
      then current_setting('maw3ady.booking_read_shop',true) else 'present_malformed' end,
  'clock_utc',to_char(clock_stamp at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'statement_utc',to_char(statement_stamp at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'transaction_utc',to_char(transaction_stamp at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'clock_epoch_us',(extract(epoch from clock_stamp)*1000000)::text,
  'clock_minus_created_us',(extract(epoch from clock_stamp-shop_created_at)*1000000)::text,
  'clock_minus_trial_start_us',(extract(epoch from clock_stamp-trial_started_at)*1000000)::text,
  'trial_end_minus_clock_us',(extract(epoch from trial_ends_at-clock_stamp)*1000000)::text,
  'shop',case when shop_id is not null then jsonb_build_object('id',shop_id,'xmin',shop_xmin,
    'created_at',to_char(shop_created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) end,
  'subscription',case when subscription_id is not null then jsonb_build_object(
    'id',subscription_id,'shop_id',shop_id,'xmin',subscription_xmin,'status',status,
    'trial_started_at',to_char(trial_started_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    'trial_ends_at',to_char(trial_ends_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    'current_period_start',current_period_start,'current_period_end',current_period_end,
    'cancel_at_period_end',cancel_at_period_end,'cancelled_at',cancelled_at,
    'cancellation_reason',cancellation_reason,'suspended_at',suspended_at,'suspended_by',suspended_by,
    'suspension_reason',suspension_reason,'grace_period_ends_at',grace_period_ends_at,
    'annual_refund_used',annual_refund_used,'annual_refund_used_at',annual_refund_used_at) end,
  'predicates',jsonb_build_object('start_equals_created',trial_started_at=shop_created_at,
    'end_equals_start_plus_720h',trial_ends_at=trial_started_at+interval '720 hours','clean',clean,
    'status_trialing',status='trialing','clock_at_or_after_start',clock_stamp>=trial_started_at,'clock_before_end',clock_stamp<trial_ends_at,
    'raw_trial_available_at_observation',coalesce(shop_created_at is not null and trial_started_at=shop_created_at
      and trial_ends_at=trial_started_at+interval '720 hours' and clean and status='trialing'
      and clock_stamp>=trial_started_at and clock_stamp<trial_ends_at,false))
) value from facts`;

export function raceObservations(label, shop, user, requestId) {
  const data = {
    case: label,
    scope: {
      shop_id: shop.shop,
      service_id: shop.service,
      fixture_staff_id: shop.staff[0],
      customer_user_id: user.id,
      request_id: requestId,
    },
    qualification:
      "Fictional fixture observations only. Each raw read has one materialized clock; statement/transaction times are separately labelled. None is the failed command's private post-wait authorization stamp. No auth claims or credentials are captured.",
    events: [],
    sql_errors: [],
    read_errors: [],
  };
  function result(label, value) {
    const fields = [
      "appointment_id",
      "shop_id",
      "staff_id",
      "time_off_id",
      "operation",
      "version",
      "changed_at",
      "replayed",
      "status",
      "is_blocked",
    ];
    data.events.push({
      label,
      result: Object.fromEntries(
        fields
          .filter((field) => value?.[field] !== undefined)
          .map((field) => [field, value[field]]),
      ),
    });
  }
  async function sample(connection, label) {
    const start = hostPoint();
    try {
      const value = (await connection.query(factsSql, [shop.shop])).rows[0]
        .value;
      data.events.push({ label, host: bracket(start), raw: value });
    } catch (error) {
      // A diagnostic read must never replace the original command/assertion.
      data.read_errors.push({
        label,
        host: bracket(start),
        error: sqlError(error),
      });
    }
  }
  async function run(label, action) {
    const start = hostPoint();
    try {
      const value = await action();
      data.events.push({ label, host: bracket(start), outcome: "resolved" });
      return value;
    } catch (error) {
      const original = {
        label,
        host: bracket(start),
        error: error.bookingOriginalSql ?? sqlError(error),
        rollback_error: error.bookingRollback ?? null,
      };
      data.sql_errors.push(original);
      error.bookingRace ??= data;
      throw error;
    }
  }
  return { data, sample, run, result };
}
