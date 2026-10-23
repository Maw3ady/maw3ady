export const hoursCopy = {
  title: "Opening hours & closures",
  dashboard: "Dashboard",
  account: "Account",
  boundary:
    "Private shop setup · Asia/Beirut. This does not publish your hours or enable bookings.",
  select: "Choose a shop",
  choose: "View hours",
  unavailable: "Hours are unavailable for this selection or session.",
  trial_available:
    "Your original trial allows changes to private hours and future closures.",
  trial_expired:
    "Your trial has ended. You can read saved hours and closures, but cannot add, correct or cancel a closure.",
  entitlement_unavailable:
    "Write access is unavailable. Your saved hours, closures and authorized receipts remain readable.",
  timezone_unavailable:
    "Timezone conversion is unavailable. Stored facts remain readable; new changes are unavailable.",
  trialEnd: "Original trial ends",
  weekly: "Weekly opening hours",
  closures: "Closures",
  create: "Add closure",
  edit: "Correct closure",
  readOnly: "Saved closure",
  weekHelp:
    "Save all seven days together. Unconfigured means unknown; closed means no opening. Split overnight hours across both days, including Saturday to Sunday. 24:00 is an end boundary only.",
  states: { unconfigured: "Unconfigured", closed: "Closed", open: "Open" },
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
  save: "Save closure",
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
  closureWarning:
    "Closures only remove opening time. After your original trial expires, or once a closure starts, you cannot correct or cancel it.",
  kind: "Closure type",
  allDay: "All day",
  timed: "Specific times",
  firstDate: "First date (inclusive)",
  lastDate: "Last date (inclusive)",
  startLocal: "Start in Beirut",
  endLocal: "End in Beirut (exclusive)",
  reason: "Private reason (optional)",
  reasonHelp:
    "Visible only in this shop’s authorized closure detail. Maximum 200 characters; one line.",
  fold: "This wall time occurs twice. Choose an occurrence explicitly.",
  gap: "This local time does not exist. Choose another time.",
  chooseOccurrence: "Choose occurrence",
  earlier: "Earlier",
  later: "Later",
  offset: "offset",
  utc: "UTC",
  cancel: "Cancel closure",
  confirmCancel:
    "I understand cancellation is permanent and confirm cancelling this closure.",
  cancelled: "Cancelled",
  scheduled: "Scheduled",
  started: "Started — changes unavailable",
  past: "Past — changes unavailable",
  from: "From date",
  through: "Through date",
  filter: "Show",
  filters: { current: "Not cancelled", cancelled: "Cancelled", all: "All" },
  apply: "Apply dates and filter",
  empty: "No closures overlap these dates.",
  next: "Next page",
  paging:
    "This is a current view. Changing dates or filters restarts pagination.",
  errors: {
    invalid_hours_request:
      "Check all fields, dates and intervals. Nothing was changed by this rejected request.",
    invalid_local_time:
      "The selected local time or offset is not valid in Beirut. Check the occurrence choice.",
    not_authorized:
      "This session is no longer authorized. Sign in with your password.",
    hours_unavailable: "This shop or closure is unavailable.",
    trial_expired:
      "Your original trial has ended. New changes, including cancellation, are unavailable.",
    entitlement_unavailable:
      "Write entitlement is unavailable. You may still recover an authorized exact receipt.",
    timezone_unavailable:
      "Timezone conversion is unavailable. Keep your exact retry details if the earlier result was unknown.",
    temporarily_unavailable:
      "The request could not complete. Keep your draft and try again.",
    hours_changed:
      "Someone changed these facts. Your draft is retained; reload current facts before editing again.",
    hours_key_reused:
      "This request key has a different payload. Reload current facts before making a new change.",
    hours_unchanged:
      "These normalized facts are already saved. No new version was created.",
    closure_duplicate:
      "A non-cancelled closure already has these exact boundaries.",
    closure_started:
      "This closure has started and can no longer be corrected or cancelled.",
    closure_cancelled:
      "This closure is already cancelled and cannot be changed.",
    csrf: "This form could not be verified. Reload the page.",
    unknown: "The outcome could not be confirmed.",
  },
} as const;
