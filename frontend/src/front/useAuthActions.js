import { useCallback, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { auth, googleProvider } from "@/firebase";
import { useProvisionUser } from "@/lib/users-api";

const MESSAGES = {
  "auth/invalid-credential": "That email and password don’t match. Try again or reset your password.",
  "auth/wrong-password": "That email and password don’t match. Try again or reset your password.",
  "auth/user-not-found": "That email and password don’t match. Try again or reset your password.",
  "auth/invalid-email": "That doesn’t look like an email address.",
  "auth/email-already-in-use": "There’s already an account with this email. Sign in instead.",
  "auth/weak-password": "Use at least 6 characters for your password.",
  "auth/too-many-requests": "Too many tries. Wait a minute, then try again.",
  "auth/network-request-failed": "Couldn’t reach the server. Check your connection and try again.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups and try again.",
  "auth/operation-not-allowed": "This sign-in method isn’t switched on yet. Try another one.",
};
// Closing the Google window is a choice, not an error.
const SILENT = new Set(["auth/popup-closed-by-user", "auth/cancelled-popup-request"]);

/** Every way into the game. One pending action at a time, errors as inline copy. */
export function useAuthActions() {
  const navigate = useNavigate();
  const location = useLocation();
  const provisionUser = useProvisionUser();
  const [pending, setPending] = useState(null);
  const [error, setError] = useState("");
  const clearError = useCallback(() => setError(""), []);
  // Room invites pass `from`, so signing in lands back in the room.
  const from = location.state?.from;

  const attempt = async (name, action, to) => {
    setPending(name);
    setError("");
    try {
      await action();
      navigate(from || to);
    } catch (cause) {
      if (SILENT.has(cause?.code)) return;
      console.error(`${name} failed:`, cause);
      setError((cause?.status === 409 && "That username is taken. Try another.") || MESSAGES[cause?.code] || "Something went wrong on our side. Try again.");
    } finally {
      setPending(null);
    }
  };

  return {
    pending,
    error,
    clearError,
    signIn: ({ email, password }) =>
      attempt("signin", () => signInWithEmailAndPassword(auth, email, password), "/dashboard"),
    signUp: ({ email, password, username }) =>
      attempt(
        "signup",
        async () => {
          // A taken username fails after Firebase has made the account, so a
          // retry picks that account back up instead of hitting "email in use".
          const current = auth.currentUser;
          const user =
            current?.email === email.toLowerCase()
              ? current
              : (await createUserWithEmailAndPassword(auth, email, password)).user;
          await provisionUser.mutateAsync({ user, body: { username } });
        },
        "/dashboard"
      ),
    google: () =>
      attempt(
        "google",
        async () => {
          const { user } = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
          const username = user.displayName || user.email.split("@")[0];
          try {
            await provisionUser.mutateAsync({ user, body: { username } });
          } catch (cause) {
            if (cause?.status !== 409) throw cause;
            // Two people share a name: keep it, add digits. Renaming lives in the profile.
            const digits = String(crypto.getRandomValues(new Uint16Array(1))[0] % 10000).padStart(4, "0");
            await provisionUser.mutateAsync({ user, body: { username: `${username.slice(0, 19)}-${digits}` } });
          }
        },
        "/dashboard"
      ),
    guest: () =>
      attempt(
        "guest",
        async () => {
          const { user } = await signInAnonymously(auth);
          await provisionUser.mutateAsync({ user });
        },
        "/start-game"
      ),
  };
}
