export const staffCopy = {
  title: "Private staff catalog",
  dashboard: "Your applications",
  account: "Account",
  select: "Select an approved shop",
  choose: "Open catalog",
  unavailable:
    "This private catalog is unavailable. Select an approved shop you own. If you arrived from confirmation or recovery, log out and sign in with your password first.",
  boundary:
    "Staff profiles stay private and provide no account access. Catalog eligibility alone does not establish available booking slots. Working hours and time off are separate.",
  draft:
    "Drafts and retry details stay only in this page's memory. Navigation or reload can lose them. Once a request key is lost, creating again may create another staff profile.",
  trial_available: "Changes are available during the shop's original trial.",
  trial_expired:
    "The original trial has ended. You can read your catalog, but cannot make new changes. Late approval does not restart the trial.",
  entitlement_unavailable:
    "Write access is unavailable because the original trial cannot be confirmed. Your catalog remains read-only. No paid or grace entitlement is assumed.",
  trialStart: "Original trial start",
  trialEnd: "Original trial end",
  noDates: "Original trial dates unavailable",
  create: "Create staff profile",
  edit: "Edit staff profile",
  save: "Save changes",
  catalog: "Back to catalog",
  name: "Staff name",
  assignments: "Service assignments",
  assignmentsHelp:
    "Select up to 100 services. Inactive services may be assigned. Selection is retained as you load more options; removing a service is explicit.",
  retainedArchived:
    "Archived service retained; if removed, it cannot be assigned again.",
  eligible: "Catalog eligible",
  ineligible: "Currently ineligible",
  noEligible:
    "No assigned service is currently catalog eligible. Activation can still be saved; this does not create available slots.",
  noAssignments: "No services assigned.",
  moreOptions: "Load more services",
  optionsFailed:
    "Service options could not be loaded. Your selection is unchanged. Try loading again.",
  newInactive:
    "New staff profiles are inactive. Activate separately after reviewing their assignments.",
  order: "Display order",
  active: "Active · private",
  inactive: "Inactive",
  archived: "Archived",
  activate: "Activate privately",
  deactivate: "Deactivate",
  archive: "Archive staff profile",
  archiveConfirm:
    "I understand that archiving is permanent in this version. The record is retained and cannot be restored. Saved working hours and time off become read-only, including future periods; archiving does not cancel them.",
  filter: "Show staff profiles",
  filters: {
    current: "Current",
    active: "Active",
    inactive: "Inactive",
    archived: "Archived",
  },
  apply: "Apply filter",
  next: "Next page",
  empty: "No staff profiles in this view.",
  paging:
    "This is a current view. Changes between pages can move staff profiles; return to the first page to start again.",
  retry: "Retry exact request",
  pending: "Saving…",
  retryHelp:
    "The outcome is unknown. This request is frozen. Retry the exact request to recover its receipt, including after trial expiry. We will then reload the current staff profile.",
  saved: "Receipt confirmed. Loading the current staff profile…",
  readOnly: "Read-only staff profile",
  archivedNotice:
    "This staff profile is archived. Its record is retained; editing, activation and restoration are unavailable.",
  reload: "Reload current staff profile",
  dirty: "Leave this page and lose the draft or retry details?",
  errors: {
    invalid_staff_request:
      "Use a name of 2–100 characters without control characters, display order 0–9999, and at most 100 distinct services.",
    assignment_unavailable:
      "One or more new assignments are unavailable. Reload service options before trying again; your draft has been retained.",
    staff_version_exhausted:
      "This profile cannot accept another version. No change was made.",
    not_authorized:
      "Your current session no longer authorizes this request. Sign in again if needed.",
    trial_expired: "The original trial has ended. No new change was made.",
    staff_unavailable:
      "This staff profile or shop is unavailable to your current account.",
    staff_changed:
      "Someone changed this staff profile. Reload the current staff profile before making a new change. Your draft has not been merged.",
    staff_key_reused:
      "This request key was already used for a different request. No change was made.",
    staff_archived: "This staff profile is archived and cannot be changed.",
    staff_unchanged: "No values changed. No receipt or history was added.",
    entitlement_unavailable:
      "The original trial cannot authorize new changes. No change was made.",
    temporarily_unavailable: "The request could not complete. Try again.",
    csrf: "This form could not be verified. Reload the page.",
    unknown: "The outcome is unknown. Retry the exact request.",
  },
} as const;
