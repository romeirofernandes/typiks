import { useEffect, useMemo, useState } from "react";
import { firebase, lastPlayer, rememberPlayer } from "@/lib/session";
import { AuthContext } from "./auth-context";

const RETRY_MS = 3000;

/** What the app knows of a player. It can exist before Firebase does; a token then simply takes a little longer. */
const playerOf = (uid) => ({
  uid,
  async getIdToken(fresh) {
    const { auth } = await firebase();
    await auth.authStateReady();
    const { currentUser } = auth;
    if (currentUser?.uid !== uid) throw new Error("Not signed in any more");
    return currentUser.getIdToken(fresh);
  },
});

const signedInAs = ({ uid, guest }) => ({ currentUser: playerOf(uid), guest, loading: false });
const NOBODY = { currentUser: null, guest: false, loading: false };

/**
 * Who is signed in. Firebase only knows after asking Google, so until then it is whoever was here last time; if that
 * turns out wrong they end up on the sign-in page. `loading` is for a browser that has never been here.
 * `guest` turns false when a guest adds a way to sign in, which keeps the same player.
 */
export function AuthProvider({ children }) {
  const [state, setState] = useState(() => {
    const last = lastPlayer();
    return last ? signedInAs(last) : { ...NOBODY, loading: true };
  });

  useEffect(() => {
    let stop = null;
    let retry = 0;
    let gone = false;
    const listen = () => firebase().then(({ auth, onIdTokenChanged }) => {
      if (gone) return;
      stop = onIdTokenChanged(auth, (user) => {
        const player = user && { uid: user.uid, guest: user.isAnonymous };
        rememberPlayer(player);
        setState((now) => {
          if (!player) return NOBODY;
          // the same player stays the same object, so nothing that hangs on it starts over
          if (now.currentUser?.uid !== player.uid) return signedInAs(player);
          return now.guest === player.guest ? now : { ...now, guest: player.guest };
        });
      });
    }).catch((error) => {
      console.error("Firebase did not load:", error);
      if (gone) return;
      setState((now) => (now.loading ? NOBODY : now));
      retry = setTimeout(listen, RETRY_MS);
    });
    listen();
    return () => {
      gone = true;
      clearTimeout(retry);
      stop?.();
    };
  }, []);

  const value = useMemo(() => ({ state }), [state]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
