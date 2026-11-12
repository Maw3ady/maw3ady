export const bookingCatalogCopy = {
  title: "Prepare online bookings",
  resources: "Resources",
  addons: "Add-ons",
  settings: "Booking settings",
  boundary:
    "Configure your offerings, then explicitly choose what customers can see and book.",
  selectShop: "Choose a shop",
  choose: "Continue",
  unavailable: "This shop or record is unavailable.",
  dashboard: "Dashboard",
  account: "Account",
  save: "Save changes",
  create: "Create",
  edit: "Edit",
  back: "Back to catalog",
  name: "Name",
  description: "Description (optional)",
  order: "Display order",
  type: "Resource type",
  price: "Price (USD)",
  duration: "Additional duration (minutes)",
  resourceTypes: { room: "Room", station: "Station", equipment: "Equipment" },
  active: "Active",
  inactive: "Inactive",
  archived: "Archived",
  activate: "Activate",
  deactivate: "Deactivate",
  archive: "Archive",
  archiveConfirm:
    "Archive this record permanently? Existing appointment snapshots and allocations are retained.",
  noItems: "No records on this page.",
  next: "Next page",
  filter: "Show",
  apply: "Apply filter",
  filters: {
    current: "Current",
    active: "Active",
    inactive: "Inactive",
    archived: "Archived",
  },
  trial_available: "Your original trial allows configuration changes.",
  trial_expired:
    "Your trial has ended. Retained configuration remains readable; new configuration changes are unavailable.",
  entitlement_unavailable:
    "Configuration is read-only because current entitlement could not be established.",
  draft:
    "Unsent changes and exact retry keys are kept only in this page. Reloading or leaving discards them.",
  dirty:
    "Leave this page and discard unsent changes or the unresolved retry key?",
  retry: "Retry the same request",
  retryHelp:
    "The result is uncertain. Keep this exact request to recover its original result safely.",
  retryLimit:
    "Three exact retries have been attempted. Keep this page open, or inspect the current catalog before deliberately starting again.",
  reload: "Reload current record",
  saved: "Saved. Loading current facts…",
  published: "Published",
  private: "Private",
  publish: "Publish shop",
  unpublish: "Unpublish shop",
  publicDescription: "Public shop description (optional)",
  publicFields:
    "Customers can see the shop name, locality, categories, timezone, this description, enabled services and online staff names. Business contacts and resource details stay private.",
  publicationNeeds:
    "Publishing requires an active approved shop, usable locality, an eligible online service, active online assigned staff, configured weeks and enough active resource units.",
  services: "Service offerings",
  staff: "Online staff",
  online: "Available for online booking",
  enableOnline: "Enable online booking",
  disableOnline: "Disable online booking",
  requirements: "Resource requirements",
  requirementsDeclared:
    "I have configured this service’s resource requirements, including an intentional empty set.",
  addonDeclared:
    "I have configured this service’s compatible add-ons, including an intentional empty set.",
  none: "None required",
  quantity: "Required quantity",
  compatibility: "Compatible add-ons",
  loadMore: "Load more add-ons",
  staleAddon:
    "Inactive or archived; retained for history, unavailable to customers.",
  configBounds:
    "Each booking selects at most 10 distinct extras. Treatment totals cannot exceed 720 minutes or USD 10,000. Resources stay occupied through the trailing buffer.",
  deposit: "Offline deposit",
  requiresDeposit: "Require an offline deposit",
  depositAmount: "Fixed deposit amount (USD)",
  deadline: "Payment window (hours, blank uses shop default)",
  instructions: "Offline payment instructions (blank uses shop default)",
  defaultDeadline: "Shop default payment window (hours)",
  defaultInstructions: "Shop default instructions",
  unconfigured: "Not configured",
  refundable: "Customer cancellation deposit is refundable within the cutoff",
  refundCutoff: "Refund cutoff before appointment (hours)",
  depositHelp:
    "A deposit is applied to the total and cannot exceed the base service price. The full payment window must end before the appointment. Uploading a receipt does not confirm payment.",
  serviceMissing:
    "Choose a service to configure its requirements, add-ons and deposit terms.",
  weeklyMissing:
    "Configure this staff member’s working week before enabling online booking.",
  periods: "Dated unavailability",
  newPeriod: "Add unavailability",
  periodKind: "Period type",
  allDay: "All day",
  timed: "Timed",
  startDate: "First date",
  endDate: "Last date (inclusive)",
  startLocal: "Start in Asia/Beirut",
  endLocal: "End in Asia/Beirut (exclusive)",
  startOccurrence: "Start occurrence",
  endOccurrence: "End occurrence",
  chooseOccurrence: "Choose an occurrence",
  gap: "This local time does not exist. Choose another time.",
  reason: "Private reason (optional)",
  cancelPeriod: "Cancel unavailability",
  cancelConfirm:
    "Cancel this future unavailability? Its history will be retained.",
  cancelled: "Cancelled",
  scheduled: "Scheduled",
  correct: "Correct period",
  periodHelp:
    "Future periods only. At most 31 inclusive dates or 168 elapsed hours, within 366 local calendar days. Changes cannot invalidate existing held appointments.",
  recordedUtc: "Recorded UTC interval",
  periodFrozen:
    "Started, cancelled or archived periods remain readable. New edits are unavailable.",
  errors: {
    invalid_catalog_request:
      "Check the fields and limits. Nothing was applied.",
    invalid_local_time: "Choose a valid local time and occurrence.",
    not_authorized: "Sign in again with a verified normal account.",
    trial_expired:
      "The original trial has ended; new configuration changes are unavailable.",
    catalog_unavailable: "This record is unavailable.",
    catalog_changed: "This record changed. Reload and reconcile your edits.",
    catalog_archived: "This record is terminal and cannot be changed.",
    catalog_unchanged: "There are no changes to save.",
    catalog_key_reused:
      "This request key already identifies different changes.",
    catalog_limit_reached:
      "The shop already has 100 current records in this catalog. Archive an unused record first.",
    catalog_version_exhausted: "The record cannot accept another version.",
    selection_unavailable:
      "A selected add-on is no longer eligible. Reload and review the complete selection.",
    configuration_unavailable:
      "Complete the offering, schedules, resources and deposit prerequisites before enabling publication or online booking.",
    period_started: "This period has already started and cannot be changed.",
    period_duplicate:
      "An uncancelled period already has these exact boundaries.",
    appointment_conflict:
      "This change would invalidate a held appointment. Cancel or reschedule that appointment first.",
    entitlement_unavailable: "Write entitlement could not be established.",
    timezone_unavailable:
      "Timezone conversion is unavailable. Existing recorded facts are retained.",
    temporarily_unavailable:
      "The operation is temporarily unavailable. Try the same request again.",
    csrf: "Reload the page before submitting.",
    unknown:
      "The result could not be confirmed. Use the exact retry before starting a different request.",
  },
} as const;
