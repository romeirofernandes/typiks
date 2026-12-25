const NO_MATCH = "That email and password don’t match. Try again or reset your password.";
const MESSAGES = {
  "auth/invalid-credential": NO_MATCH,
  "auth/wrong-password": NO_MATCH,
  "auth/user-not-found": NO_MATCH,
  "auth/invalid-email": "That doesn’t look like an email address.",
  "auth/email-already-in-use": "There’s already an account with this email. Sign in instead.",
  "auth/credential-already-in-use": "That Google account already plays here. Sign out and sign in with it instead.",
  "auth/weak-password": "Use at least 6 characters for your password.",
  "auth/too-many-requests": "Too many tries. Wait a minute, then try again.",
  "auth/network-request-failed": "Couldn’t reach the server. Check your connection and try again.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups and try again.",
  "auth/operation-not-allowed": "This sign-in method isn’t switched on yet. Try another one.",
};
// Closing the Google window is a choice, not an error.
const SILENT = new Set(["auth/popup-closed-by-user", "auth/cancelled-popup-request"]);

/** What to say when signing in or up fails, or null when there is nothing to say. */
export function authMessage(cause) {
  if (SILENT.has(cause?.code)) return null;
  if (cause?.status === 409) return "That username is taken. Try another.";
  if (cause?.status === 400) return cause.message;
  return MESSAGES[cause?.code] ?? "Something went wrong on our side. Try again.";
}
