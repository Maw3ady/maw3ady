// Server action messages are deliberately independent of provider error text.
export const authMessages = {
  csrf: "This request could not be verified. Reload the page and try again.",
  fields: "This form contains fields that cannot be changed.",
  unauthorized: "Please sign in again to continue.",
  redirect: "Choose a valid local destination.",
  code: "That code is invalid or has expired. Request a new code and try again.",
  recovery: "Start a new password reset to continue.",
  profileSaved: "Your profile has been updated.",
  login: "Unable to sign in. Check your details and confirm your email.",
  rate: "Please wait before trying again.",
  invalid: "Check the highlighted fields.",
  unavailable: "Account access is temporarily unavailable. Please try again.",
  sent: "If this address is eligible, a new code will arrive shortly. Wait at least one minute before requesting another.",
  signup:
    "We could not finish signing up. Please try again later or sign in if you already have an account.",
  password:
    "We could not change your password. Request a fresh recovery code and try again.",
  signout: "We could not end your session. Please try signing out again.",
  name: "Enter a name of 1–100 characters without control characters.",
  email: "Enter a valid email address.",
  passwordRule:
    "Use 12–128 characters with an uppercase letter, a lowercase letter and a number.",
  passwordRequired: "Enter your password.",
  passwordMatch: "The passwords must match.",
  codeRule: "Enter the six-digit code from your email.",
  language: "Choose English, Arabic or French.",
} as const;
