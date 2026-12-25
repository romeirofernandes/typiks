import { useEffect, useMemo, useState } from "react";
import { onIdTokenChanged } from "firebase/auth";
import { auth } from "@/firebase";
import { AuthContext } from "./auth-context";

/** Who is signed in. `guest` turns false when a guest adds a way to sign in, which keeps the same user. */
export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [guest, setGuest] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => onIdTokenChanged(auth, (user) => {
    setCurrentUser(user);
    setGuest(Boolean(user?.isAnonymous));
    setLoading(false);
  }), []);

  const value = useMemo(() => ({ state: { currentUser, guest, loading } }), [currentUser, guest, loading]);
  return <AuthContext.Provider value={value}>{loading ? null : children}</AuthContext.Provider>;
}
