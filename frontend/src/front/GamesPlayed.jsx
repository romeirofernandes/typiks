import { NumberRoll } from "@/components/motion/number-roll";
import { formatCount } from "@/lib/utils";
import { useGamesPlayed } from "./useGamesPlayed";

/** How many games have been played on typiks. Stays away until there is a real number to show. */
export function GamesPlayed() {
  const games = useGamesPlayed();
  if (!games) return null;
  return (
    <p className="front-games">
      <strong><NumberRoll text={formatCount(games)} /></strong> {games === 1 ? "game" : "games"} played
    </p>
  );
}
