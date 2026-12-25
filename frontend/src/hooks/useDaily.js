import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useDevice } from "@/hooks/useDevice";
import { apiFetch } from "@/lib/api-client";
import { dailyKeys } from "@/lib/query-keys";
import { handIn } from "@/race/daily-try";

/** Today's race on this device: { day, endsAt, total, top, me, started, streak }. */
export function useDaily() {
  const { state: { currentUser } } = useAuth();
  const device = useDevice();
  return useQuery({
    queryKey: dailyKeys.board(currentUser?.uid, device),
    queryFn: async () => {
      // a race that could not be handed in earlier goes first, so it is on the board we are about to read
      await handIn(currentUser, device);
      return (await apiFetch(currentUser, `/api/daily?device=${device}`)).data;
    },
    enabled: Boolean(currentUser),
    staleTime: 30_000,
  });
}
