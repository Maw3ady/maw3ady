export const adminCopy = {
  entry: "Administrator access",
  setup: "Set up your authenticator",
  challenge: "Confirm administrator access",
  description: "Use a six-digit code from your authenticator app to continue.",
  boundary:
    "This page confirms administrator access. Application review requires separate owner-role authority. No operational or financial actions are available.",
  ready: "Administrator access confirmed",
  denied: "Administrator access is unavailable for this session.",
  account: "Back to account",
  login: "Sign in to your account",
  start: "Start TOTP setup",
  another: "Start another setup",
  warning:
    "Your setup key is shown only now. Reloading or leaving loses this display. Keep it private; do not share or capture it. Unfinished factors are retained; this application never removes a factor.",
  qr: "Scan this private setup code with your authenticator app",
  manual: "Manual setup key",
  code: "Authenticator code",
  factor: "Authenticator",
  verify: "Verify code",
  pending:
    "An unfinished setup exists. If you saved its key, confirm it below. Otherwise you can explicitly start another setup, up to three pending factors. At the limit, further setup is unavailable here. No automatic reset or factor removal is performed.",
  working: "Please wait…",
  recovery:
    "Verified factor replacement, removal and lost-device recovery are not available here. Password recovery does not remove the authenticator requirement.",
  errors: {
    capacity:
      "Setup capacity has been reached. Existing factors are retained. Use a saved authenticator; automatic removal and recovery are unavailable.",
    denied:
      "Access changed or this operation is unavailable. Return to your account and sign in again.",
    invalid: "Enter exactly six digits and use a listed authenticator.",
    csrf: "This request could not be verified. Reload the page and try again.",
    rate: "Too many attempts. Wait ten minutes before trying again.",
    unavailable:
      "The request could not be completed. Reload to check the current setup state before retrying.",
    code: "The code could not be verified. Use a fresh code from your authenticator.",
  },
} as const;
