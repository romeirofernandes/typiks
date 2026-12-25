import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useFriends } from "@/hooks/useFriends";
import { presence } from "@/lib/presence";
import { meKeys } from "@/lib/query-keys";

function Present({ user }) {
  const queryClient = useQueryClient();
  const { data: friends } = useFriends();

  useEffect(() => {
    const stop = presence.on("poke", () => queryClient.invalidateQueries({ queryKey: meKeys.social() }));
    const leave = presence.enter(user);
    return () => {
      leave();
      stop();
    };
  }, [user, queryClient]);

  // new friends, or one less: look again who is here
  const ids = friends?.map(({ id }) => id).sort().join();
  useEffect(() => { if (ids) presence.refresh(); }, [ids]);

  return <Outlet />;
}

/** Every page you need an account for. Friends see you online on all of them, races included. */
export default function SignedIn() {
  const { state: { currentUser, loading } } = useAuth();
  const { pathname } = useLocation();
  if (loading) return null;
  if (!currentUser) return <Navigate to="/signin" replace state={{ from: pathname }} />;
  return <Present user={currentUser} />;
}
