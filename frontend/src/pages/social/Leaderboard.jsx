import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { m, useReducedMotion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TextSkeleton } from "@/components/ui/skeleton";
import { Award01Icon, StarIcon } from "hugeicons-react";
import { UserAvatar } from "@/components/ui/user-avatar";
import { getTierByRating } from "@/lib/player-meta";
import { apiFetch } from "@/lib/api-client";
import { leaderboardKeys } from "@/lib/query-keys";
import { formatCount, formatPercent } from "@/lib/utils";

function getRankIcon(rank) {
  switch (rank) {
    case 1:
      return <Award01Icon className="h-5 w-5 text-chart-1" />;
    case 2:
      return <Award01Icon className="h-5 w-5 text-chart-2" />;
    case 3:
      return <Award01Icon className="h-5 w-5 text-chart-3" />;
    default:
      return null;
  }
}

function getRatingColor(rating) {
  if (rating >= 1600) return "text-chart-5";
  if (rating >= 1400) return "text-chart-4";
  if (rating >= 1200) return "text-chart-3";
  if (rating >= 1000) return "text-chart-2";
  return "text-muted-foreground";
}

function getRatingBadge(rating) {
  return getTierByRating(rating);
}

// The endpoint returns the top 10. While it loads, the real podium and table
// render with these rows and skeleton values, so nothing moves when data lands.
const PLACEHOLDER_ROWS = Array.from({ length: 10 }, (_, index) => ({
  rank: index + 1,
  username: "",
  rating: 0,
  gamesPlayed: 0,
  winRate: 0,
}));

function AvatarSkeleton() {
  return <span aria-hidden="true" className="inline-flex h-8 w-8 shrink-0 animate-pulse rounded-full bg-muted" />;
}

const Leaderboard = () => {
  const reduceMotion = useReducedMotion();

  const leaderboardQuery = useQuery({
    queryKey: leaderboardKeys.top(),
    queryFn: () =>
      apiFetch("/api/users/leaderboard/top").then(
        ({ data }) => data.leaderboard || []
      ),
    staleTime: 5 * 60 * 1000,
  });

  const loading = leaderboardQuery.isPending;
  const leaderboard = useMemo(
    () => (loading ? PLACEHOLDER_ROWS : leaderboardQuery.data ?? []),
    [loading, leaderboardQuery.data]
  );
  // a skeleton bar in place of a value while loading
  const value = (content, width) => (loading ? <TextSkeleton className={width} /> : content);
  const avatar = (username) => (loading ? <AvatarSkeleton /> : <UserAvatar username={username} size="md" plain />);

  const topThree = useMemo(
    () => leaderboard.filter((player) => player.rank <= 3).sort((a, b) => a.rank - b.rank),
    [leaderboard]
  );

  const podium = useMemo(
    () => [2, 1, 3].map((rank) => topThree.find((player) => player.rank === rank)).filter(Boolean),
    [topThree]
  );

  const mobilePodium = useMemo(
    () => [1, 2, 3].map((rank) => topThree.find((player) => player.rank === rank)).filter(Boolean),
    [topThree]
  );

  return (
    <div className="min-h-[78svh] text-foreground">
      <div className="space-y-5">
        <m.div
          initial={{ opacity: 0, y: reduceMotion ? 0 : -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="space-y-4"
        >
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border/80 pb-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                Season Ranking
              </p>
              <h1 className="mt-1 text-2xl font-sans font-semibold sm:text-3xl">
                Leaderboard
              </h1>
            </div>
          </div>

          {podium.length > 0 ? (
            <>
              <div className="grid grid-cols-1 gap-2 sm:hidden">
                {mobilePodium.map((player, index) => (
                  <m.div
                    key={`mobile-${player.rank}`}
                    initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: index * 0.04 }}
                    className="rounded-md border border-border/70 bg-card p-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {getRankIcon(player.rank)}
                        <p className="text-sm font-medium">#{player.rank}</p>
                      </div>
                      <span className="text-xs text-muted-foreground tabular-nums">{value(formatPercent(player.winRate), "w-8")} WR</span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      {avatar(player.username)}
                      <p className="truncate text-lg font-semibold" title={player.username}>{value(player.username, "w-28")}</p>
                    </div>
                    <p className={`mt-1 text-sm font-medium tabular-nums ${getRatingColor(player.rating)}`}>
                      {value(player.rating, "w-[4ch]")} rating
                    </p>
                  </m.div>
                ))}
              </div>

              <div className="hidden gap-2 sm:grid sm:grid-cols-3 sm:items-end">
                {podium.map((player, index) => (
                <m.div
                  key={player.rank}
                  initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: index * 0.04 }}
                  className={`relative overflow-hidden rounded-md border border-border/70 bg-card p-3 shadow-sm sm:row-start-1 ${
                    player.rank === 1
                      ? "sm:col-start-2 sm:min-h-[180px]"
                      : player.rank === 2
                        ? "sm:col-start-1 sm:min-h-[150px]"
                        : "sm:col-start-3 sm:min-h-[120px]"
                  }`}
                >
                  <div className={`absolute inset-x-0 bottom-0 h-2 ${
                    player.rank === 1 ? "bg-chart-1/75" : player.rank === 2 ? "bg-chart-2/70" : "bg-chart-3/70"
                  }`} />
                  <div className="absolute inset-x-3 bottom-2 h-1 rounded-full bg-foreground/5" />
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {getRankIcon(player.rank)}
                      <p className="text-sm font-medium">#{player.rank}</p>
                    </div>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {value(formatPercent(player.winRate), "w-8")} WR
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    {avatar(player.username)}
                    <p className="truncate text-lg font-semibold" title={player.username}>{value(player.username, "w-28")}</p>
                  </div>
                  <p
                    className={`mt-1 text-sm font-medium tabular-nums ${getRatingColor(
                      player.rating
                    )}`}
                  >
                    {value(player.rating, "w-[4ch]")} rating
                  </p>
                </m.div>
                ))}
              </div>
            </>
          ) : null}
        </m.div>

        <m.div
          initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.08 }}
        >
          <Card className="border-border/80 bg-card/85 backdrop-blur-[1px]">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <StarIcon className="h-5 w-5 text-primary" />
                Rankings
              </CardTitle>
            </CardHeader>

            <CardContent className="p-0">
              {leaderboard.length === 0 ? (
                <div className="px-4 pb-6 pt-2 text-sm text-muted-foreground">
                  No players ranked yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  {/* fixed layout: columns don't re-flow when names replace the skeleton */}
                  {/* phones keep rank / player / rating; tier, win rate and games come back as width allows */}
                  <table className="w-full table-fixed">
                    <thead>
                      <tr className="border-y border-border/80 text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="w-16 px-3 py-3 sm:w-20 sm:px-4">Rank</th>
                        <th className="px-3 py-3 sm:px-4">Player</th>
                        <th className="hidden w-32 px-4 py-3 md:table-cell">Tier</th>
                        <th className="w-20 px-3 py-3 text-right sm:w-24 sm:px-4">Rating</th>
                        <th className="hidden w-24 px-4 py-3 text-right lg:table-cell">Games</th>
                        <th className="hidden w-28 px-4 py-3 text-right sm:table-cell">Win Rate</th>
                      </tr>
                    </thead>

                    <tbody>
                      {leaderboard.map((player, index) => {
                        const badge = getRatingBadge(player.rating);

                        return (
                          <m.tr
                            key={player.rank}
                            initial={{ opacity: 0, x: reduceMotion ? 0 : -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.2, delay: 0.1 + index * 0.03 }}
                            className={`border-b border-border/70 ${
                              player.rank <= 3 ? "bg-primary/5" : ""
                            }`}
                          >
                            <td className="px-3 py-3 sm:px-4">
                              <div className="flex items-center gap-2 font-medium tabular-nums">
                                <span className="inline-flex h-5 w-5 items-center justify-center">
                                  {getRankIcon(player.rank)}
                                </span>
                                <span className="w-5 text-right">{player.rank}</span>
                              </div>
                            </td>

                            <td className="px-3 py-3 sm:px-4">
                              <span className="inline-flex max-w-full items-center gap-2 font-semibold">
                                {avatar(player.username)}
                                <span className="min-w-0 wrap-anywhere">{value(player.username, "w-28")}</span>
                              </span>
                            </td>

                            <td className="hidden px-4 py-3 md:table-cell">
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${loading ? "border-border" : badge.color}`}
                              >
                                {/* own span so the skeleton sits in a text line (inline-flex has none) */}
                                <span>{value(badge.label, "w-12")}</span>
                              </span>
                            </td>

                            <td className="px-3 py-3 text-right sm:px-4">
                              <span
                                className={`text-base font-semibold tabular-nums ${getRatingColor(
                                  player.rating
                                )}`}
                              >
                                {value(player.rating, "w-[4ch]")}
                              </span>
                            </td>

                            <td className="hidden px-4 py-3 text-right tabular-nums lg:table-cell">{value(formatCount(player.gamesPlayed), "w-8")}</td>
                            <td className="hidden px-4 py-3 text-right font-medium tabular-nums sm:table-cell">
                              {value(formatPercent(player.winRate), "w-10")}
                            </td>
                          </m.tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </m.div>

      </div>
    </div>
  );
};

export default Leaderboard;
