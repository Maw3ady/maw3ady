export const schedulesCopy = {
  title: "Staff working hours & time off",
  dashboard: "Dashboard",
  account: "Account",
  boundary:
    "Private staff setup · Asia/Beirut. This does not publish your hours or enable bookings.",
  select: "Choose staff",
  choose: "View working hours",
  unavailable: "Hours are unavailable for this selection or session.",
  trial_available:
    "Your original trial allows changes to private hours and future time off.",
  trial_expired:
    "Your trial has ended. You can read saved hours and time off, but cannot add, correct or cancel a period.",
  entitlement_unavailable:
    "Write access is unavailable. Your saved hours, time off and authorized receipts remain readable.",
  timezone_unavailable:
    "Timezone conversion is unavailable. Stored facts remain readable; new changes are unavailable.",
  trialEnd: "Original trial ends",
  weekly: "Weekly working hours",
  timeOff: "Time off",
  create: "Add time off",
  edit: "Correct time off",
  readOnly: "Saved time off",
  staffArchived:
    "Archived staff: saved schedules and exact receipts remain readable. New changes are unavailable.",
  inactive:
    "Inactive staff can be configured. This does not activate them or grant account access.",
  independence:
    "These hours are independent of shop hours. Outside-shop intervals are retained. Future booking availability must intersect both schedules and subtract shop closures and staff time off. No available slots are created here.",
  shopHours: "View shop opening hours",
  catalog: "Staff profile",
  staff_archived:
    "This staff profile is archived. Schedules and time off are read-only.",
  bounds:
    "Plan up to 366 calendar days ahead: 1-31 inclusive dates for all-day time off, or 1 minute to 168 elapsed hours for timed periods. New periods must start in the future. Overlaps are retained; exact non-cancelled duplicates are rejected.",
  normalizationPreview: "Normalized week preview",
  weekHelp:
    "Save all seven days together. Unconfigured means unknown; non-working means no working time. Split overnight hours across both days, including Saturday to Sunday. 24:00 is an end boundary only.",
  states: {
    unconfigured: "Unconfigured",
    non_working: "Non-working",
    working: "Working",
  },
  days: [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ],
  start: "Start",
  end: "End",
  addInterval: "Add interval",
  removeInterval: "Remove interval",
  saveWeek: "Save complete week",
  normalized:
    "Intervals are sorted and adjacent intervals are joined when saved.",
  unknownWarning:
    "Returning this day to unconfigured removes its declared schedule. Continue?",
  save: "Save time off",
  saving: "Saving…",
  saved: "Saved. Current facts have been reloaded.",
  draft:
    "Unsent changes and retry details stay only on this page. Reloading or leaving loses them.",
  dirty:
    "Leave this page and discard unsent changes or exact retry details? A new request cannot recover a lost key.",
  reload: "Discard draft and reload current facts",
  retry: "Retry exact request",
  retryHelp:
    "The result is unknown. Keep this page open and retry the same request; it may already have committed.",
  timeOffWarning:
    "Time off only removes this staff member’s potential working time. After your original trial expires, once a period starts, or after the staff profile is archived, you cannot correct or cancel it.",
  kind: "Time off type",
  allDay: "All day",
  timed: "Specific times",
  firstDate: "First date (inclusive)",
  lastDate: "Last date (inclusive)",
  startLocal: "Start in Beirut",
  endLocal: "End in Beirut (exclusive)",
  reason: "Private reason (optional)",
  reasonHelp:
    "Visible only in this shop’s authorized time off detail. Maximum 200 characters; one line.",
  fold: "This wall time occurs twice. Choose an occurrence explicitly.",
  gap: "This local time does not exist. Choose another time.",
  chooseOccurrence: "Choose occurrence",
  earlier: "Earlier",
  later: "Later",
  offset: "offset",
  utc: "UTC",
  cancel: "Cancel time off",
  confirmCancel:
    "I understand cancellation is permanent and confirm cancelling this time off.",
  cancelled: "Cancelled",
  scheduled: "Scheduled",
  started: "Started — changes unavailable",
  past: "Past — changes unavailable",
  from: "From date",
  through: "Through date",
  filter: "Show",
  filters: { current: "Not cancelled", cancelled: "Cancelled", all: "All" },
  apply: "Apply dates and filter",
  empty: "No time off overlaps these dates.",
  next: "Next page",
  paging:
    "This is a current view. Changing dates or filters restarts pagination.",
  errors: {
    invalid_staff_schedule_request:
      "Check all fields, dates and intervals. Nothing was changed by this rejected request.",
    invalid_local_time:
      "The selected local time or offset is not valid in Beirut. Check the occurrence choice.",
    not_authorized:
      "This session is no longer authorized. Sign in with your password.",
    staff_schedule_unavailable: "This staff member or time off is unavailable.",
    trial_expired:
      "Your original trial has ended. New changes, including cancellation, are unavailable.",
    entitlement_unavailable:
      "Write entitlement is unavailable. You may still recover an authorized exact receipt.",
    timezone_unavailable:
      "Timezone conversion is unavailable. Keep your exact retry details if the earlier result was unknown.",
    temporarily_unavailable:
      "The request could not complete. Keep your draft and try again.",
    schedule_changed:
      "Someone changed these facts. Your draft is retained; reload current facts before editing again.",
    schedule_key_reused:
      "This request key has a different payload. Reload current facts before making a new change.",
    schedule_unchanged:
      "These normalized facts are already saved. No new version was created.",
    time_off_duplicate:
      "A non-cancelled period already has these exact boundaries for this staff member.",
    time_off_started:
      "This time off has started and can no longer be corrected or cancelled.",
    time_off_cancelled:
      "This time off is already cancelled and cannot be changed.",
    staff_archived:
      "This staff profile is archived. New changes are unavailable.",
    schedule_version_exhausted:
      "This version cannot be increased. No change was made.",
    csrf: "This form could not be verified. Reload the page.",
    unknown: "The outcome could not be confirmed.",
  },
} as const;
