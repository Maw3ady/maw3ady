export const shopCopy = {
  title: "Introduce your shop",
  eyebrow: "Your next chapter",
  description:
    "Share the essentials. Your application stays private while it awaits review.",
  account: "My account",
  applications: "My applications",
  newApplication: "Apply for another shop",
  unavailable:
    "Shop applications are not available yet. Reviewed location data is required before you can apply. Your account is ready to use.",
  failure: "We could not load your applications. Please try again later.",
  draftWarning:
    "Your progress stays in this page only. Reloading or leaving the page clears an unfinished application.",
  steps: [
    "Shop basics",
    "Categories",
    "Location",
    "Contact",
    "Review",
  ] as const,
  name: "Shop name",
  slug: "Shop URL name",
  slugHint:
    "Use 3–50 letters, numbers and hyphens. Spaces become hyphens. This cannot be changed here after submission.",
  descriptionLabel: "Description (optional)",
  categories: "Choose one to five categories",
  categoryLabels: {
    barber: "Barber",
    hair_salon: "Hair salon",
    nails: "Nails",
    makeup: "Makeup",
    spa: "Spa",
  },
  city: "Locality",
  chooseCity: "Choose a locality",
  neighborhood: "Neighborhood (optional)",
  noNeighborhood: "No applicable subdivision",
  address: "Street address (optional)",
  phone: "Shop phone (optional)",
  phoneHint: "Include + and 8–15 digits.",
  email: "Shop contact email (optional)",
  next: "Continue",
  back: "Back",
  submit: "Submit application",
  working: "Submitting…",
  retry: "Retry the same submission",
  review:
    "Check your details before submitting. Your 30-day trial starts when your shop is created, including time awaiting review. Submission does not approve or publish your shop.",
  success: "Application received. Your shop is awaiting review.",
  dashboardTitle: "Your shop applications",
  dashboardDescription:
    "A private view of your applications and decisions. Approval does not publish your shop or enable operations.",
  empty: "You have no applications available to this account.",
  selectApplication: "Choose an application",
  viewApplication: "View application",
  selectionHint: "Choose one of your applications to view its details.",
  selectionUnavailable: "This application is not available to this account.",
  pending: "Awaiting review",
  outcomes: {
    pending: "Awaiting review",
    active: "Application approved",
    rejected: "Application rejected",
  },
  rejectedBoundary:
    "Editing, reopening, appeals and resubmission are not available here. The original URL remains reserved.",
  decisionRecorded: "Decision recorded",
  missingTrial: "Original trial information is unavailable.",
  reservedUrl: "Reserved URL (not published)",
  trial: "30-day trial",
  trialStart: "Started",
  trialEnd: "Ends",
  expired: "Trial expired. The original trial has not restarted.",
  remaining: "days remaining",
  created: "Submitted",
  errors: {
    invalid_application:
      "Check your application details and selected location.",
    not_authorized:
      "Your verified account no longer has access to this application. Log in again or check your applications.",
    shop_url_unavailable:
      "That shop URL is already reserved in this locality. Choose another URL name.",
    submission_key_reused:
      "This submission already belongs to different details. Check your applications before starting again.",
    submission_limit_reached:
      "You have created three shops in the past 24 hours. Please wait for the earliest creation to leave that window before applying again.",
    temporarily_unavailable:
      "Applications are temporarily unavailable. Please try again later.",
    unknown:
      "We could not confirm the outcome. Keep this page open and retry the same submission, or check My applications. Retrying will not create a duplicate.",
    csrf: "This request could not be verified. Reload the page and try again.",
  },
  validation: {
    name: "Enter a shop name of 2–100 characters without control characters.",
    slug: "Enter a URL name using 3–50 ASCII letters, numbers and hyphens.",
    description:
      "Use up to 1,000 plain-text characters without control characters.",
    categories: "Choose one to five different categories.",
    city_id: "Choose an available locality.",
    neighborhood_id:
      "Choose a neighborhood in the selected locality, or leave it blank.",
    address_line: "Use up to 200 characters without control characters.",
    phone: "Use + followed by 8–15 digits, or leave it blank.",
    email: "Enter a valid email of at most 254 characters, or leave it blank.",
  },
} as const;
