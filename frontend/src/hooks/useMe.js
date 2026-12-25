import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useDevice } from "@/hooks/useDevice";
import { apiFetch } from "@/lib/api-client";
import { meKeys } from "@/lib/query-keys";
import { makePlayer } from "@/lib/users-api";

const storageKey = (uid, device) => `typiks:me:${uid}:${device}`;

function lastTime(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? undefined;
  } catch {
    return undefined;
  }
}

function remember(key, me) {
  try {
    localStorage.setItem(key, JSON.stringify(me));
  } catch {
    // private windows can refuse; then the next visit starts empty
  }
}

/** You, on this device: { username, rating, races, wins, best, weekBest, speed, accuracy }. Starts from what it was last time. */
export function useMe() {
  const { state: { currentUser } } = useAuth();
  const device = useDevice();
  const uid = currentUser?.uid;
  return useQuery({
    queryKey: meKeys.racer(uid, device),
    queryFn: async () => {
      const read = () => apiFetch(currentUser, `/api/me?device=${device}`);
      const { data } = await read().catch(async (error) => {
        if (error.status !== 404) throw error;
        // signed in, but the connection went before there was a player
        await makePlayer(currentUser);
        return read();
      });
      remember(storageKey(uid, device), data);
      return data;
    },
    enabled: Boolean(uid),
    placeholderData: () => lastTime(storageKey(uid, device)),
  });
}
