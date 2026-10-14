export const serviceCopy = {
  title: "Private service catalog",
  dashboard: "Your applications",
  account: "Account",
  select: "Select an approved shop",
  choose: "Open catalog",
  unavailable:
    "This private catalog is unavailable. Select an approved shop you own. If you arrived from confirmation or recovery, log out and sign in with your password first.",
  boundary:
    "Services stay private. Activation does not publish a service or enable bookings.",
  draft:
    "Drafts and retry details stay only in this page's memory. Navigation or reload can lose them. Once a request key is lost, creating again may create another service.",
  trial_available: "Changes are available during the shop's original trial.",
  trial_expired:
    "The original trial has ended. You can read your catalog, but cannot make new changes. Late approval does not restart the trial.",
  entitlement_unavailable:
    "Write access is unavailable because the original trial cannot be confirmed. Your catalog remains read-only. No paid or grace entitlement is assumed.",
  trialStart: "Original trial start",
  trialEnd: "Original trial end",
  noDates: "Original trial dates unavailable",
  create: "Create service",
  edit: "Edit service",
  save: "Save changes",
  catalog: "Back to catalog",
  name: "Service name",
  description: "Description (optional, single line)",
  category: "Category",
  price: "Price (USD)",
  duration: "Duration (minutes)",
  buffer: "Trailing buffer (minutes)",
  order: "Display order",
  active: "Active · private",
  inactive: "Inactive",
  archived: "Archived",
  activate: "Activate privately",
  deactivate: "Deactivate",
  archive: "Archive service",
  archiveConfirm:
    "I understand that archiving is permanent in this version. The record is retained and cannot be restored.",
  filter: "Show services",
  filters: {
    current: "Current",
    active: "Active",
    inactive: "Inactive",
    archived: "Archived",
  },
  apply: "Apply filter",
  next: "Next page",
  empty: "No services in this view.",
  paging:
    "This is a current view. Changes between pages can move services; return to the first page to start again.",
  retry: "Retry exact request",
  pending: "Saving…",
  unknown:
    "The outcome is unknown. This request is frozen. Retry the exact request to recover its receipt, including after trial expiry. We will then reload the current service.",
  saved: "Receipt confirmed. Loading the current service…",
  readOnly: "Read-only service",
  archivedNotice:
    "This service is archived. Its record is retained; editing, activation and restoration are unavailable.",
  reload: "Reload current service",
  dirty: "Leave this page and lose the draft or retry details?",
  errors: {
    invalid_service_request:
      "Check the service fields and allowed ranges. Prices use at most two decimal places. Text cannot contain control characters.",
    not_authorized:
      "Your current session no longer authorizes this request. Sign in again if needed.",
    trial_expired: "The original trial has ended. No new change was made.",
    service_unavailable:
      "This service or shop is unavailable to your current account.",
    service_changed:
      "Someone changed this service. Reload the current service before making a new change. Your draft has not been merged.",
    service_key_reused:
      "This request key was already used for a different request. No change was made.",
    service_archived: "This service is archived and cannot be changed.",
    service_unchanged: "No values changed. No receipt or history was added.",
    entitlement_unavailable:
      "The original trial cannot authorize new changes. No change was made.",
    temporarily_unavailable: "The request could not complete. Try again.",
    csrf: "This form could not be verified. Reload the page.",
    unknown: "The outcome is unknown. Retry the exact request.",
  },
} as const;
