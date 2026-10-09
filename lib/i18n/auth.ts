export const authCopy = {
  navigation: {
    home: "Maw3ady home",
    login: "Log in",
    signup: "Create an account",
    account: "My account",
    backToLogin: "Back to login",
    forgotPassword: "Forgot password?",
  },
  brand: {
    eyebrow: "A little time for you",
    title: "Your time.\nYour space.",
    description:
      "Personal care starts with making room for yourself. Welcome to Maw3ady.",
    footnote: "Made for Lebanon. Built around you.",
  },
  fields: {
    fullName: "Full name",
    email: "Email address",
    password: "Password",
    newPassword: "New password",
    confirmPassword: "Confirm new password",
    code: "Six-digit code",
    language: "Preferred language",
    passwordHint:
      "Use at least 12 characters, including an uppercase letter, a lowercase letter and a number.",
    nameHint:
      "Use the name you would like us to call you. Up to 100 characters.",
    codeHint:
      "Enter the six-digit code from your email. It can only be used once.",
    languageHint:
      "We will save your preference. Maw3ady is currently available in English only.",
  },
  languages: { en: "English", ar: "Arabic", fr: "French" },
  form: {
    working: "Please wait…",
    errorHeading: "Please check your details",
    successHeading: "All set",
    requiredHint: "All fields are required.",
  },
  signup: {
    eyebrow: "Your account",
    title: "Make yourself at home.",
    description:
      "Create your Maw3ady account with your email and a secure password.",
    submit: "Create account",
    footer: "Already have an account?",
    note: "We will send you a code to confirm your email address.",
  },
  login: {
    eyebrow: "Welcome back",
    title: "A moment for you.",
    description: "Log in to manage your Maw3ady account.",
    submit: "Log in",
    footer: "New to Maw3ady?",
    unconfirmed: "Still need to confirm your email?",
    verify: "Enter your confirmation code",
    notices: {
      confirmed: "Your email is confirmed. You can now log in.",
      reset: "Your password has been reset. Log in with your new password.",
      "signed-out": "You have logged out of this browser session.",
    },
  },
  verify: {
    eyebrow: "One more step",
    title: "Check your inbox.",
    description:
      "Enter the code we sent to your email address to finish creating your account.",
    submit: "Confirm email",
    resendTitle: "Need a new code?",
    resendDescription:
      "Check your spam folder first. For your security, requests for new codes are limited.",
    resendSubmit: "Send a new code",
  },
  forgot: {
    eyebrow: "Account recovery",
    title: "Let’s get you back in.",
    description:
      "Enter your email address. If your account is eligible, we will send a code to help you reset your password.",
    submit: "Send recovery code",
    haveCode: "Already have a recovery code?",
    enterCode: "Enter recovery code",
  },
  recover: {
    eyebrow: "Account recovery",
    title: "Check your inbox.",
    description:
      "Enter the recovery code sent to your email address. This confirms that you can reset your password.",
    submit: "Continue to reset password",
    newCode: "Request a new recovery code",
  },
  reset: {
    eyebrow: "A fresh start",
    title: "Choose a new password.",
    description:
      "Choose a strong password you do not use elsewhere. Then log in with your new password.",
    submit: "Reset password",
  },
  account: {
    eyebrow: "Your Maw3ady",
    title: "A space of your own.",
    description: "Keep your account details just the way you like them.",
    profileTitle: "Personal details",
    profileDescription: "Update your name and preferred language.",
    emailTitle: "Your email",
    emailVerified: "Email confirmed",
    emailHint: "This is the email address you use to log in.",
    securityTitle: "Account security",
    securityDescription:
      "Need a new password? We will send a recovery code to your email address.",
    resetLink: "Reset your password",
    submit: "Save changes",
    logoutTitle: "Finished for now?",
    logoutDescription: "Log out of your current session on this browser.",
    logout: "Log out",
  },
  home: {
    eyebrow: "Personal care, your way",
    title: "Make time for yourself.",
    description:
      "Your Maw3ady account is a place to start. Set up your profile and make yourself at home.",
  },
} as const;
