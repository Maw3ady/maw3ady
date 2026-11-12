import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);
const second = 1_000_000_000n;
const millisecond = 1_000_000n;
const expectedKernel = "6.6.87.2-microsoft-standard-WSL2";
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

// This has no apply mode, input argument, or nonzero timex.modes assignment.
// The zero-mode syscall only reads the installed x86_64 timex ABI.
export const guestClockScript = `import ctypes,json,os,pathlib,platform,time
assert platform.machine() == 'x86_64'
assert platform.release() == '${expectedKernel}'
assert os.sysconf('SC_CLK_TCK') == 100
class Timeval(ctypes.Structure):
 _fields_=[('tv_sec',ctypes.c_long),('tv_usec',ctypes.c_long)]
class Timex(ctypes.Structure):
 _fields_=([('modes',ctypes.c_uint)]+[(x,ctypes.c_long) for x in ['offset','freq','maxerror','esterror']]+[('status',ctypes.c_int)]+[(x,ctypes.c_long) for x in ['constant','precision','tolerance']]+[('time',Timeval)]+[(x,ctypes.c_long) for x in ['tick','ppsfreq','jitter']]+[('shift',ctypes.c_int)]+[(x,ctypes.c_long) for x in ['stabil','jitcnt','calcnt','errcnt','stbcnt']]+[('tai',ctypes.c_int),('padding',ctypes.c_int*11)])
assert ctypes.sizeof(ctypes.c_long)==8 and ctypes.sizeof(Timex)==208
assert Timex.modes.offset==0 and Timex.freq.offset==16 and Timex.tick.offset==88
lib=ctypes.CDLL(None,use_errno=True)
lib.adjtimex.argtypes=[ctypes.POINTER(Timex)]
lib.adjtimex.restype=ctypes.c_int
value=Timex()
assert value.modes==0
state=lib.adjtimex(ctypes.byref(value))
assert state>=0, 'modes0 read errno='+str(ctypes.get_errno())
boot=pathlib.Path('/proc/sys/kernel/random/boot_id').read_text().strip()
raw_before=time.clock_gettime_ns(time.CLOCK_MONOTONIC_RAW)
wall=time.clock_gettime_ns(time.CLOCK_REALTIME)
mono=time.clock_gettime_ns(time.CLOCK_MONOTONIC)
raw_after=time.clock_gettime_ns(time.CLOCK_MONOTONIC_RAW)
print(json.dumps({'boot':boot,'kernel':platform.release(),'realtime_ns':str(wall),'monotonic_ns':str(mono),'raw_before_ns':str(raw_before),'raw_after_ns':str(raw_after),'tick':str(value.tick),'freq_scaled_ppm':str(value.freq),'status':value.status,'state':state,'requested_modes':0}))
`;

export const databaseClockSql = `with tick as materialized(select clock_timestamp() stamp)
select pg_backend_pid() backend_pid,current_database() database_name,current_user,
current_setting('transaction_read_only') transaction_read_only,
current_setting('TimeZone') database_timezone,
pg_postmaster_start_time()::text postmaster_started,
(tick.stamp at time zone 'UTC')::text||'Z' clock_utc,(extract(epoch from tick.stamp)*1000000)::bigint::text clock_us,
(statement_timestamp() at time zone 'UTC')::text||'Z' statement_utc,
(transaction_timestamp() at time zone 'UTC')::text||'Z' transaction_utc,
(extract(epoch from statement_timestamp())*1000000)::bigint::text statement_us,
(extract(epoch from transaction_timestamp())*1000000)::bigint::text transaction_us from tick`;

const mark = () => ({
  monotonic_before_ns: process.hrtime.bigint().toString(),
  utc: new Date().toISOString(),
  monotonic_after_ns: process.hrtime.bigint().toString(),
});
const integer = (value) => {
  assert.match(value, /^-?\d+$/);
  return BigInt(value);
};
const monotonicBefore = (value) => integer(value.monotonic_before_ns);
const monotonicAfter = (value) => integer(value.monotonic_after_ns);
const utcNs = (value) => BigInt(Date.parse(value.utc)) * millisecond;
const safeError = (error) => ({
  name: error.name,
  code: error.code ?? null,
  message: String(error.message).slice(0, 1200),
});

function properties(text, separator) {
  const entries = text
    .split(/\r?\n/)
    .filter((line) => line.includes(separator))
    .map((line) => {
      const at = line.indexOf(separator);
      return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
    });
  assert.equal(new Set(entries.map(([key]) => key)).size, entries.length);
  return Object.fromEntries(entries);
}

export function secondsNs(value) {
  const match = /^(\d+)(?:\.(\d{1,9}))?$/.exec(value);
  assert(match, "Expected exact nonnegative decimal seconds");
  return BigInt(match[1]) * second + BigInt((match[2] ?? "").padEnd(9, "0"));
}

export function parseChrony(trackingText, sourcesText) {
  const tracking = properties(trackingText, ":");
  assert.equal(tracking["Reference ID"], "50484330 (PHC0)");
  assert.equal(tracking.Stratum, "1");
  assert.equal(tracking["Leap status"], "Normal");
  const selected = sourcesText
    .split(/\r?\n/)
    .filter((line) => /^[#^=]\*/.test(line));
  assert.equal(
    selected.length,
    1,
    "Exactly one selected chrony source required",
  );
  const fields = selected[0].trim().split(/\s+/);
  assert.equal(fields[0], "#*");
  assert.equal(fields[1], "PHC0");
  assert.match(fields[3], /^-?\d+$/);
  const exponent = Number(fields[3]);
  assert(exponent >= 0 && exponent <= 20, "Unsupported PHC poll interval");
  assert.match(fields[4], /^[0-7]+$/);
  assert(parseInt(fields[4], 8) > 0, "Selected PHC source is unreachable");
  const ref = tracking["Ref time (UTC)"];
  assert.match(
    ref,
    /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) [A-Z][a-z]{2} \d{2} \d{2}:\d{2}:\d{2} \d{4}$/,
  );
  const refMs = Date.parse(ref + " GMT");
  assert(Number.isFinite(refMs));
  const update = /^(\d+(?:\.\d+)?) seconds$/.exec(tracking["Update interval"]);
  assert(update, "Unrecognized chrony actual update interval");
  return {
    source: "chrony PHC0",
    reference: tracking["Reference ID"],
    reference_time_utc: ref,
    reference_time_ns: (BigInt(refMs) * millisecond).toString(),
    poll_seconds: String(2 ** exponent),
    actual_update_interval_seconds: update[1],
    tracking,
    selected: selected[0],
  };
}

export function parseWindowsSync(text) {
  const fields = properties(text, ":");
  assert.match(fields["Leap Indicator"] ?? "", /^0(?:\s|\(|$)/);
  assert.match(fields["State Machine"] ?? "", /^2(?:\s|\(|$)/);
  const stratum = Number((fields.Stratum ?? "").split(/\s/)[0]);
  assert(stratum >= 1 && stratum <= 15);
  assert(
    fields.Source &&
      !/Local CMOS|Free-running|unspecified/i.test(fields.Source),
  );
  assert(
    fields["Last Successful Sync Time"] &&
      !/unspecified|never/i.test(fields["Last Successful Sync Time"]),
  );
  // Error2 means the last received measurement was stale, not that the state
  // machine is unsynchronized. Retain age/error/dispersion without inventing
  // an age cutoff or making a resynchronization decision in this reader.
  return fields;
}

export function parseUbuntuSync(text, serviceText) {
  const fields = properties(text, "=");
  const service = properties(serviceText, "=");
  assert.equal(service.ActiveState, "active");
  assert.equal(service.SubState, "running");
  assert.match(service.MainPID ?? "", /^[1-9]\d*$/);
  assert.match(service.InvocationID ?? "", /^[a-f0-9]{32}$/);
  assert(fields.ServerName && fields.ServerAddress && fields.PollIntervalUSec);
  const message = fields.NTPMessage;
  assert(message, "No actual Ubuntu synchronization message");
  const item = (key) => {
    const match = new RegExp("(?:[ {,])" + key + "=([^,}]+)").exec(message);
    assert(match, "Missing Ubuntu synchronization field: " + key);
    return match[1].trim();
  };
  assert.equal(item("Leap"), "0");
  assert.equal(item("Ignored"), "no");
  assert(Number(item("Stratum")) >= 1 && Number(item("Stratum")) <= 15);
  assert.match(item("PacketCount"), /^\d+$/);
  return {
    fields,
    service,
    packet_count: item("PacketCount"),
    source: `${fields.ServerName}/${fields.ServerAddress}`,
    poll_interval: fields.PollIntervalUSec,
  };
}

function elapsedEnvelope(first, last) {
  return [
    monotonicBefore(last.host_before) - monotonicAfter(first.host_after),
    monotonicAfter(last.host_after) - monotonicBefore(first.host_before),
  ];
}

function within(value, low, high, reason) {
  assert(
    value >= low && value <= high,
    `${reason}: ${value} outside [${low},${high}] ns`,
  );
}

function checkHostBracket(value) {
  assert(
    monotonicAfter(value.host_before) >= monotonicBefore(value.host_before),
  );
  assert(monotonicAfter(value.host_after) >= monotonicBefore(value.host_after));
  assert(monotonicBefore(value.host_after) > monotonicAfter(value.host_before));
  assert(
    utcNs(value.host_after) >= utcNs(value.host_before),
    "Host wall clock moved backward during a read",
  );
}

export function assessClockSample(first, previous, current) {
  const comparisons = [];
  for (const kind of ["database", "guest"]) {
    const now = current[kind];
    checkHostBracket(now);
    const wall =
      kind === "database"
        ? integer(now.value.clock_us) * 1000n
        : integer(now.value.realtime_ns);
    const precision = kind === "database" ? 1000n : 0n;
    // Date carries millisecond precision; PostgreSQL carries microseconds.
    // These are representation/transport bounds, not business tolerances.
    within(
      wall,
      utcNs(now.host_before) - precision,
      utcNs(now.host_after) + millisecond + precision,
      kind + " UTC does not fit the measured host read bracket",
    );
    if (previous) {
      assert(
        utcNs(now.host_before) >= utcNs(previous[kind].host_after),
        "Host UTC moved backward between reads",
      );
      for (const prior of [previous[kind], first[kind]]) {
        const oldWall =
          kind === "database"
            ? integer(prior.value.clock_us) * 1000n
            : integer(prior.value.realtime_ns);
        assert(
          wall > oldWall,
          kind + " actual wall clock stalled or moved backward",
        );
        const [low, high] = elapsedEnvelope(prior, now);
        const comparison = {
          clock: kind,
          origin: prior === first[kind] ? "first" : "previous",
          host_elapsed_lower_ns: low.toString(),
          host_elapsed_upper_ns: high.toString(),
          wall_elapsed_ns: (wall - oldWall).toString(),
          wall_quantization_bound_ns: precision.toString(),
        };
        within(
          wall - oldWall,
          low - precision,
          high + precision,
          kind +
            " elapsed wall clock disagrees with measured host elapsed bounds",
        );
        if (kind === "guest") {
          within(
            integer(now.value.monotonic_ns) - integer(prior.value.monotonic_ns),
            low,
            high,
            "Guest adjusted monotonic rate disagrees with host bounds",
          );
          const rawLow =
            integer(now.value.raw_before_ns) -
            integer(prior.value.raw_after_ns);
          const rawHigh =
            integer(now.value.raw_after_ns) -
            integer(prior.value.raw_before_ns);
          assert(rawLow > 0n && rawHigh >= rawLow);
          assert(
            rawHigh >= low && rawLow <= high,
            "Guest RAW elapsed envelope disagrees with host bounds",
          );
          comparison.adjusted_elapsed_ns = (
            integer(now.value.monotonic_ns) - integer(prior.value.monotonic_ns)
          ).toString();
          comparison.raw_elapsed_lower_ns = rawLow.toString();
          comparison.raw_elapsed_upper_ns = rawHigh.toString();
        }
        comparisons.push(comparison);
      }
    }
  }
  assert.equal(current.database.value.database_name, "postgres");
  assert.equal(current.database.value.current_user, "postgres");
  assert.equal(current.database.value.transaction_read_only, "on");
  assert.equal(
    current.database.value.backend_pid,
    first.database.value.backend_pid,
  );
  assert.equal(
    current.database.value.postmaster_started,
    first.database.value.postmaster_started,
  );
  assert.equal(
    current.database.value.transaction_us,
    first.database.value.transaction_us,
  );
  for (const key of ["clock_us", "statement_us", "transaction_us"])
    integer(current.database.value[key]);
  assert.match(current.guest.value.boot, /^[a-f0-9-]{36}$/);
  assert.equal(current.guest.value.boot, first.guest.value.boot);
  assert.equal(current.guest.value.kernel, expectedKernel);
  assert.equal(current.guest.value.requested_modes, 0);
  assert.equal(
    current.guest.value.tick,
    "10000",
    "Read-only tick observation is not10000",
  );
  assert(
    integer(current.guest.value.raw_after_ns) >=
      integer(current.guest.value.raw_before_ns),
  );
  return comparisons;
}

export function assessSyncObservations(observations, boot) {
  assert(observations.length > 0);
  const initial = observations[0];
  let previous = initial,
    fresh = 0,
    maxPeriod = 0n;
  for (const current of observations) {
    assert.equal(current.system_boot, boot);
    assert.equal(current.docker_boot, boot);
    assert.equal(current.chrony.reference, initial.chrony.reference);
    assert.equal(current.windows.Source, initial.windows.Source);
    assert.equal(current.ubuntu.source, initial.ubuntu.source);
    assert.deepEqual(current.ubuntu.service, initial.ubuntu.service);
    assert(
      integer(current.ubuntu.packet_count) >=
        integer(previous.ubuntu.packet_count),
      "Ubuntu packet counter reset",
    );
    const marker = integer(current.chrony.reference_time_ns);
    assert(
      marker >= integer(previous.chrony.reference_time_ns),
      "Chrony reference marker moved backward",
    );
    if (marker > integer(previous.chrony.reference_time_ns)) fresh++;
    const update = current.chrony.actual_update_interval_seconds;
    const decimalPlaces = update.split(".")[1]?.length ?? 0;
    const displayUnit = 10n ** BigInt(9 - decimalPlaces);
    for (const value of [
      secondsNs(current.chrony.poll_seconds),
      secondsNs(update) + displayUnit,
    ]) {
      if (value > maxPeriod) maxPeriod = value;
    }
    previous = current;
  }
  const covered =
    monotonicBefore(previous.host_before) - monotonicAfter(initial.host_after);
  return {
    named_coverage_source: "chrony PHC0",
    fresh_reference_measurement_advances: fresh,
    maximum_observed_period_ns: maxPeriod.toString(),
    update_interval_precision:
      "Human-readable update interval upper bound adds one unit of its last displayed decimal digit; exact configured poll is also included.",
    observed_host_coverage_ns: covered.toString(),
    sufficient: fresh >= 2 && maxPeriod > 0n && covered > 2n * maxPeriod,
    ubuntu_qualification:
      "Active synchronized source/status/poll and actual packet counts retained; two fresh Ubuntu packets are not asserted or required by the named PHC coverage criterion.",
  };
}

function defaultObserver(signal, commands, remainingMilliseconds) {
  const environment = Object.fromEntries(
    Object.entries(process.env).filter(([key]) =>
      /^(?:PATH|PATHEXT|SYSTEMROOT|WINDIR|COMSPEC|TEMP|TMP|USERPROFILE|LOCALAPPDATA|APPDATA|HOMEDRIVE|HOMEPATH)$/i.test(
        key,
      ),
    ),
  );
  const command = async (label, file, args) => {
    const record = { label, file, args, host_before: mark() };
    commands.push(record);
    try {
      const timeout = Math.min(10000, remainingMilliseconds());
      assert(timeout > 0, "No observer command may start after the deadline");
      const result = await exec(file, args, {
        env: environment,
        windowsHide: true,
        timeout,
        maxBuffer: 16384,
        encoding: "utf8",
        signal,
      });
      record.stdout = result.stdout.replaceAll("\0", "");
      record.stderr = result.stderr.replaceAll("\0", "");
      record.exit_code = 0;
      return record;
    } catch (error) {
      record.exit_code = error.code ?? null;
      record.failure =
        "Read-only observer command failed; unbounded subprocess diagnostics suppressed";
      record.access_denied =
        /0x80070005|access is denied|permission denied/i.test(
          String(error.stdout ?? "") + String(error.stderr ?? ""),
        ) || ["EACCES", "EPERM", 2147942405].includes(error.code);
      const failure = new Error(
        `${label} failed (${error.code ?? "unknown"}); no readiness conclusion`,
      );
      failure.readinessCategory = record.access_denied
        ? "observer_access_failure"
        : "observer_command_failure";
      throw failure;
    } finally {
      record.host_after = mark();
    }
  };
  const wsl = (label, args) => command(label, "wsl.exe", args);
  const running = async () => {
    const record = await wsl("running distributions", ["--list", "--verbose"]);
    for (const distro of ["Ubuntu", "docker-desktop"])
      assert(
        new RegExp(
          "(?:^|\\n)\\s*\\*?\\s*" + distro + "\\s+Running\\s+2(?:\\s|$)",
        ).test(record.stdout),
        "Refuse to enter a stopped distribution: " + distro,
      );
  };
  return {
    async guest() {
      await running();
      const result = await wsl("guest clocks and modes0 tick", [
        "--distribution",
        "Ubuntu",
        "--exec",
        "python3",
        "-B",
        "-c",
        guestClockScript,
      ]);
      return {
        host_before: result.host_before,
        host_after: result.host_after,
        value: JSON.parse(result.stdout),
      };
    },
    async sync() {
      await running();
      const before = mark();
      const results = await Promise.allSettled([
        command("Windows synchronization", "w32tm.exe", [
          "/query",
          "/status",
          "/verbose",
        ]),
        wsl("Ubuntu synchronization", [
          "--distribution",
          "Ubuntu",
          "--exec",
          "timedatectl",
          "show-timesync",
          "--all",
        ]),
        wsl("Ubuntu synchronization service", [
          "--distribution",
          "Ubuntu",
          "--exec",
          "systemctl",
          "show",
          "systemd-timesyncd.service",
          "--property=ActiveState,SubState,MainPID,InvocationID,ExecMainStartTimestampMonotonic",
        ]),
        wsl("chrony tracking", ["--system", "--exec", "chronyc", "tracking"]),
        wsl("chrony selected source", [
          "--system",
          "--exec",
          "chronyc",
          "-n",
          "sources",
        ]),
        wsl("system distro boot", [
          "--system",
          "--exec",
          "cat",
          "/proc/sys/kernel/random/boot_id",
        ]),
        wsl("Docker distro boot", [
          "--distribution",
          "docker-desktop",
          "--exec",
          "cat",
          "/proc/sys/kernel/random/boot_id",
        ]),
      ]);
      const failures = results.filter((r) => r.status === "rejected");
      if (failures.length) throw failures[0].reason;
      const values = results.map((r) => r.value.stdout);
      return {
        host_before: before,
        host_after: mark(),
        windows: parseWindowsSync(values[0]),
        ubuntu: parseUbuntuSync(values[1], values[2]),
        chrony: parseChrony(values[3], values[4]),
        system_boot: values[5].trim(),
        docker_boot: values[6].trim(),
      };
    },
  };
}

// Reconstruction is prerequisite setup. This gate must finish before any
// catalog/booking fixture or assertion; its outcome is not a booking test pass.
export async function requireBookingClockReadiness(state, h) {
  assert(
    state.booking && state.bookingReconstructed && !state.bookingCompileOnly,
  );
  assert.equal(process.platform, "win32");
  const artifact = path.join(
    h.directory(state.project),
    "booking-clock-readiness.json",
  );
  const attempt = path.join(
    h.directory(state.project),
    "booking-clock-readiness-started.json",
  );
  const originalHashes = await h.sourceHashes(true);
  assert.deepEqual(originalHashes, state.sourceHashes);
  const helperHash = sha256(await fs.readFile(new URL(import.meta.url)));
  assert.equal(originalHashes["scripts/booking-readiness.mjs"], helperHash);
  const ownership = await h.owned(state);
  const database = ownership.containers.filter(
    (c) => c.name === `/supabase_db_${state.project}`,
  );
  assert.equal(database.length, 1);
  const report = {
    project: state.project,
    engine: state.engine,
    database_container: {
      id: database[0].id,
      image: database[0].image,
      image_id: database[0].imageId,
    },
    helper_sha256: helperHash,
    source_hashes: originalHashes,
    acceptance: false,
    ready: false,
    phase: "prerequisite_readiness",
    qualification:
      "One fresh final reconstructed disposable database, one read-only session. No booking fixture, business timestamp, Auth/trial/deadline rule or synchronization configuration changes. Bounded readiness is not future clock stability or acceptance completion.",
    approved_criteria:
      "No backward samples or unexplained clock steps; tick remains10000; prior excessive rate absent; host/guest/database offsets consistent with measured uncertainty; more than two guest synchronization intervals with two fresh accepted synchronization observations. Insufficient coverage is not a pass.",
    minimum_seconds: 90,
    maximum_seconds: 180,
    extended_once: false,
    representation_bounds: {
      host_utc_ns: millisecond.toString(),
      database_wall_quantization_ns: "1000",
      guest_clock_nanoseconds:
        "Exact decimal strings; placement bounded by host send/receive readings",
    },
    samples: [],
    sync_observations: [],
    commands: [],
    transaction_boundaries: [],
    cleanup_errors: [],
  };
  await fs.writeFile(
    attempt,
    JSON.stringify({
      project: state.project,
      helper_sha256: helperHash,
      started: mark(),
    }) + "\n",
    { flag: "wx" },
  );
  const controller = new AbortController();
  let deadline;
  const remainingMilliseconds = () =>
    deadline === undefined
      ? 10000
      : Math.max(0, Number((deadline - process.hrtime.bigint()) / millisecond));
  const observer = defaultObserver(
    controller.signal,
    report.commands,
    remainingMilliseconds,
  );
  let db,
    endPromise,
    endFailure,
    failure,
    timer,
    transactionOpen = false;
  const endDatabase = () => {
    if (db && !endPromise)
      endPromise = db.end().catch((error) => {
        endFailure = error;
      });
    return endPromise;
  };
  const requireObservationTime = () => {
    assert(
      !controller.signal.aborted && remainingMilliseconds() > 0,
      "180-second observation deadline expired",
    );
  };
  try {
    report.phase = "observer_preflight_before_clock_window";
    report.observer_preflight = await observer.sync();
    report.phase = "same_database_clock_window";
    db = await h.connect(state);
    const before = mark();
    await db.query("begin read only");
    transactionOpen = true;
    await db.query("set local statement_timeout='5s'");
    report.transaction_boundaries.push({
      operation: "BEGIN READ ONLY",
      host_before: before,
      host_after: mark(),
    });
    const started = process.hrtime.bigint();
    deadline = started + 180n * second;
    timer = setTimeout(() => {
      controller.abort();
      // pg query_timeout alone does not cancel an active server query. Ending
      // this dedicated read-only connection closes its active-query socket.
      endDatabase();
    }, 180000);
    report.observation_started = mark();
    let nextSample = started,
      nextSync = started,
      lastProgress = started;
    while (true) {
      requireObservationTime();
      const delay = nextSample - process.hrtime.bigint();
      if (delay > 0n)
        await new Promise((resolve) =>
          setTimeout(resolve, Number(delay / millisecond)),
        );
      requireObservationTime();
      const results = await Promise.allSettled([
        (async () => {
          const timeout = Math.min(5000, remainingMilliseconds());
          assert(timeout > 0);
          await db.query({
            text: "select set_config('statement_timeout',$1,true)",
            values: [`${timeout}ms`],
            query_timeout: timeout,
          });
          requireObservationTime();
          const beforeQuery = mark();
          const value = (
            await db.query({
              text: databaseClockSql,
              query_timeout: Math.min(5000, remainingMilliseconds()),
            })
          ).rows[0];
          return { host_before: beforeQuery, host_after: mark(), value };
        })(),
        observer.guest(),
      ]);
      const errors = results.filter((r) => r.status === "rejected");
      if (errors.length) throw errors[0].reason;
      const sample = {
        index: report.samples.length,
        database: results[0].value,
        guest: results[1].value,
      };
      report.samples.push(sample);
      requireObservationTime();
      sample.elapsed_comparisons = assessClockSample(
        report.samples[0],
        report.samples.at(-2),
        sample,
      );
      if (process.hrtime.bigint() >= nextSync) {
        requireObservationTime();
        report.sync_observations.push(await observer.sync());
        requireObservationTime();
        report.coverage = assessSyncObservations(
          report.sync_observations,
          sample.guest.value.boot,
        );
        nextSync = process.hrtime.bigint() + 5n * second;
      }
      const elapsed =
        monotonicBefore(sample.database.host_before) -
        monotonicAfter(report.samples[0].database.host_after);
      const upperElapsed =
        monotonicAfter(sample.database.host_after) -
        monotonicBefore(report.samples[0].database.host_before);
      report.observed_database_window_lower_ns = elapsed.toString();
      report.observed_database_window_upper_ns = upperElapsed.toString();
      if (elapsed >= 90n * second) {
        if (report.coverage?.sufficient) break;
        if (!report.extended_once) {
          report.extended_once = true;
          console.log(
            "Booking clock readiness: extending the same observation once to180s for actual PHC update coverage.",
          );
        }
      }
      if (process.hrtime.bigint() - lastProgress >= 15n * second) {
        console.log(
          `Booking clock readiness: ${Number(elapsed / second)}s observed; ${report.samples.length} same-session samples; not yet a pass.`,
        );
        lastProgress = process.hrtime.bigint();
      }
      nextSample += second;
    }
    requireObservationTime();
    report.observation_ended = mark();
    clearTimeout(timer);
    deadline = undefined;
    report.phase = "post_observation_qualification";
    const beforeCommit = mark();
    await db.query("commit");
    transactionOpen = false;
    report.transaction_boundaries.push({
      operation: "COMMIT",
      host_before: beforeCommit,
      host_after: mark(),
    });
    const after = await h.owned(state);
    assert.deepEqual(
      after.containers.find((c) => c.id === database[0].id),
      database[0],
      "Final database ownership/state changed during readiness",
    );
    assert.deepEqual(await h.sourceHashes(true), originalHashes);
    report.ready = true;
  } catch (error) {
    failure = error;
    report.failure = {
      ...safeError(error),
      category:
        error.readinessCategory ??
        (report.phase === "observer_preflight_before_clock_window"
          ? "observer_preflight_not_ready"
          : "clock_readiness_not_established"),
    };
  } finally {
    clearTimeout(timer);
    controller.abort();
    if (db) {
      if (transactionOpen && !endPromise) {
        try {
          await db.query({ text: "rollback", query_timeout: 5000 });
        } catch (error) {
          report.cleanup_errors.push(safeError(error));
          failure ??= error;
        }
      }
      await endDatabase();
      if (endFailure) {
        report.cleanup_errors.push(safeError(endFailure));
        failure ??= endFailure;
      }
    }
    if (failure) report.ready = false;
    try {
      await fs.writeFile(artifact, JSON.stringify(report, null, 2) + "\n", {
        flag: "wx",
      });
    } catch (error) {
      if (!failure) failure = error;
      else failure.readinessEvidenceFailure = safeError(error);
    }
  }
  if (failure) throw failure;
  state.bookingClockReadiness = {
    ready: true,
    artifact: path.basename(artifact),
    helper_sha256: helperHash,
    backend_pid: report.samples[0].database.value.backend_pid,
    boot: report.samples[0].guest.value.boot,
  };
  await h.saveState(state);
  console.log(
    "Booking clock readiness passed on the final owned database; booking fixtures and acceptance may now begin.",
  );
  return report;
}
