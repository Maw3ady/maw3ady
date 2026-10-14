export const reviewCopy = {
  admin: "Administrator access",
  title: "Shop applications",
  detail: "Review application",
  entry: "Review shop applications",
  back: "Back to applications",
  unavailable: "Application review is unavailable for this session.",
  invalidCursor: "This page link is invalid. Open the application queue again.",
  empty: "No pending applications are available for you to review.",
  next: "Next page",
  inspect: "Review",
  boundary:
    "Approval records an application decision only. It does not publish the shop, enable operations or change its original trial.",
  description: "Submitted description",
  contact: "Submitted shop contact details",
  missing: "Not supplied",
  status: {
    pending: "Awaiting review",
    active: "Application approved",
    rejected: "Application rejected",
  },
  submitted: "Submitted",
  updated: "Last changed",
  location: "Location",
  categories: "Categories",
  url: "Reserved URL (not published)",
  trial: "Original 30-day trial",
  missingTrial:
    "Original trial information is unavailable. Approval is blocked.",
  started: "Started",
  ends: "Ends",
  expired: "Trial expired; approval will not restart it.",
  remaining: "days remaining",
  decided: "Decision recorded",
  reason: "Reason visible to the owner",
  choose: "Decision",
  approve: "Approve application",
  reject: "Reject application",
  confirm: "I confirm this decision and its effect.",
  record: "Record decision",
  preparing: "Preparing review controls…",
  working: "Recording decision…",
  retry: "Retry the same decision",
  reload: "Reload application",
  reasonHint:
    "Required for rejection: 10–500 characters, without control characters. The owner will see this reason.",
  draft:
    "The reason and retry details stay in this page only. Leaving or reloading clears them. Reloaded detail shows any committed decision.",
  success:
    "Decision recorded. No publication, operations, payment or notification has been enabled.",
  blockers: "Approval is unavailable",
  block: {
    owner_unavailable: "The original active, accepted owner is unavailable.",
    geography_unavailable:
      "The submitted geography is unavailable or inconsistent.",
    invalid_application_snapshot:
      "The submitted details no longer meet application validation.",
    invalid_trial_snapshot: "The original trial is missing or inconsistent.",
  },
  errors: {
    invalid_review_request:
      "Check the decision and rejection reason, then confirm.",
    not_authorized: "Your review authority is no longer available.",
    application_unavailable: "This application is no longer available to you.",
    application_changed:
      "The application changed. Reload and review the current details before deciding.",
    application_not_eligible:
      "This application is not eligible for approval. Reload to review its blockers.",
    application_already_decided:
      "A decision already exists. Reload to read the result.",
    decision_key_reused:
      "These retry details belong to a different decision. Reload to read the current result.",
    temporarily_unavailable:
      "The decision was not completed. Retry these same details.",
    csrf: "This request could not be verified. Reload before trying again.",
    unknown:
      "The outcome is unknown. Keep this page open and retry the same frozen decision, or reload to check the recorded result.",
  },
} as const;
