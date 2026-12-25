import { useCallback, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { auth, googleProvider } from "@/firebase";
import { siteUrl } from "@/lib/links";
import { authMessage } from "@/lib/auth-messages";
import { useProvisionUser } from "@/lib/users-api";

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
      if (to) navigate(from || to);
      return true;
    } catch (cause) {
      const message = authMessage(cause);
      if (message) {
        console.error(`${name} failed:`, cause);
        setError(message);
      }
      return false;
    } finally {
      setPending(null);
    }
  };

  return {
    pending,
    error,
    clearError,
    signIn: ({ email, password }) =>
      attempt("signin", () => signInWithEmailAndPassword(auth, email, password), "/play"),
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
          await provisionUser.mutateAsync({ user, username });
        },
        "/play"
      ),
    google: () =>
      attempt(
        "google",
        async () => {
          const { user } = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
          // everyone sees a username, so it is made up and never the name on their Google account
          await provisionUser.mutateAsync({ user });
        },
        "/play"
      ),
    /** Resolves to whether it went out. An address nobody uses is not told apart from one that is. */
    forgot: ({ email }) =>
      attempt("forgot", async () => {
        try {
          await sendPasswordResetEmail(auth, email, { url: `${siteUrl()}/signin` });
        } catch (cause) {
          if (cause?.code !== "auth/user-not-found") throw cause;
        }
      }),
    guest: () =>
      attempt(
        "guest",
        async () => {
          const { user } = await signInAnonymously(auth);
          await provisionUser.mutateAsync({ user });
        },
        "/play"
      ),
  };
}
