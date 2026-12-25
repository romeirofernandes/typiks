import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { formatCount } from "@/lib/utils";

/** How many races have been run on typiks. Stays away until there is a real number to show. */
export function GamesPlayed() {
  const { data: games } = useQuery({
    queryKey: ["platform-stats"],
    queryFn: () => apiFetch("/api/stats").then(({ data }) => Number(data?.totalGames) || 0),
    staleTime: 5 * 60 * 1000, // the server holds on to it that long too
  });
  if (!games) return null;
  return (
    <p className="front-games">
      <strong>{formatCount(games)}</strong> {games === 1 ? "game" : "games"} played
    </p>
  );
}
