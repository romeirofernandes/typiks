import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useDevice } from "@/hooks/useDevice";
import { historyQuery, leaderboardQuery } from "@/lib/queries";
import { loadTheRest } from "@/pages/pages";

const QUIET_MS = 1200; // the page you opened goes first

/** Fetches the other pages, and what is on them, while you look at this one. Opening them is then immediate. */
export function useWarmUp() {
  const { state: { currentUser } } = useAuth();
  const device = useDevice();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (navigator.connection?.saveData) return undefined;
    const timer = setTimeout(() => {
      // a page that does not come now is simply fetched when it is opened
      loadTheRest().forEach((loading) => loading.catch(() => {}));
      queryClient.prefetchQuery(leaderboardQuery(device));
      queryClient.prefetchQuery(historyQuery(currentUser, device));
    }, QUIET_MS);
    return () => clearTimeout(timer);
  }, [currentUser, device, queryClient]);
}
