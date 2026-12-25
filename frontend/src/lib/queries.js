import { apiFetch } from "@/lib/api-client";
import { keep, lastTime } from "@/lib/session";
import { leaderboardKeys, meKeys } from "@/lib/query-keys";

// Queries that are also fetched before their page is open.

/** The best hundred on one device. */
export const leaderboardQuery = (device) => ({
  queryKey: leaderboardKeys.device(device),
  queryFn: () => apiFetch(`/api/leaderboard?device=${device}`).then(({ data }) => keep(`board:${device}`, data.players)),
  staleTime: 60_000,
});

/** Your last hundred races: { speeds, ratings }, each [{ at, value }] with the oldest first. */
export const historyQuery = (user, device) => ({
  queryKey: meKeys.history(user.uid, device),
  queryFn: () => apiFetch(user, `/api/me/history?device=${device}`).then(({ data }) => keep(`history:${user.uid}:${device}`, data)),
  placeholderData: () => lastTime(`history:${user.uid}:${device}`),
});
