export const previewCopy = {
  title: "Schedule-fit preview",
  boundary:
    "These times fit the configured shop and staff schedules. Appointments, resources and add-ons are not checked. Nothing is reserved.",
  readAccess:
    "Preview access does not restore editing rights. Configuration changes still require the original active trial.",
  baseOnly:
    "Base service only. Add-ons are unsupported; booking eligibility is not evaluated.",
  freshness:
    "Schedules and services may change after this snapshot. Refresh to check again.",
  dashboard: "Dashboard",
  account: "Account",
  shop: "Shop",
  service: "Active service",
  staff: "Staff",
  date: "Start date in Beirut",
  choose: "Choose a service",
  any: "Any qualifying staff",
  staffHint:
    "A selected staff member must be active and assigned to this service.",
  submit: "Preview schedule fit",
  refresh: "Refresh preview",
  pending: "Checking configured schedules…",
  loading: "Loading choices…",
  nextServices: "Next services",
  nextStaff: "Next staff",
  firstServices: "First services",
  firstStaff: "First staff",
  empty: "No matching schedule times for this selection",
  snapshot: "Snapshot time (UTC)",
  start: "Start",
  serviceEnd: "Service ends",
  bufferEnd: "Required interval ends (including buffer)",
  staffWitnesses: "Qualifying staff",
  first: "First occurrence",
  success: "Schedule-fit preview refreshed. Review the matching times below.",
  second: "Second occurrence",
  timezone:
    "All candidate dates and times are in Asia/Beirut, with numeric UTC offsets.",
  errors: {
    invalid_request:
      "Choose a valid service, staff member and Beirut date from today through 30 days ahead.",
    authentication_required:
      "Your session needs verification. Reload this page or sign in again.",
    preview_denied: "This preview is not accessible for the selected shop.",
    selection_unavailable:
      "This service or staff selection no longer qualifies. Choose another selection.",
    request_too_large: "The preview request is too large.",
    preview_limit_exceeded:
      "This selection exceeds the preview limits. Try one staff member. No partial results are shown.",
    timezone_unavailable:
      "Beirut time conversion could not be verified. Please try again later.",
    preview_unavailable:
      "The preview could not be completed. Please try again.",
  },
} as const;
