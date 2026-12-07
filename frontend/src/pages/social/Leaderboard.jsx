import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { m, useReducedMotion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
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

  const leaderboard = useMemo(
    () => leaderboardQuery.data ?? [],
    [leaderboardQuery.data]
  );
  const loading = leaderboardQuery.isPending;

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

  if (loading) {
    return (
      <div className="min-h-[78svh] text-foreground">
        <div className="space-y-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border/80 pb-4">
              <div className="space-y-2">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-8 w-44" />
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-7 w-24 rounded-full" />
                <Skeleton className="h-7 w-20 rounded-full" />
                <Skeleton className="h-7 w-24 rounded-full" />
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-3 sm:items-end">
              <Skeleton className="h-[148px] rounded-md" />
              <Skeleton className="h-[172px] rounded-md" />
              <Skeleton className="h-[132px] rounded-md" />
            </div>
          </div>

          <Card className="border-border/80 bg-card/85 backdrop-blur-[1px]">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <StarIcon className="h-5 w-5 text-primary" />
                Rankings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 p-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-10 w-full" />
              ))}
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Skeleton key={idx} className="h-7 w-20 rounded-full" />
            ))}
          </div>
        </div>
      </div>
    );
  }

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
                    key={`mobile-${player.username}`}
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
                      <span className="text-xs text-muted-foreground tabular-nums">{formatPercent(player.winRate)} WR</span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <UserAvatar username={player.username} size="md" plain />
                      <p className="truncate text-lg font-semibold" title={player.username}>{player.username}</p>
                    </div>
                    <p className={`mt-1 text-sm font-medium tabular-nums ${getRatingColor(player.rating)}`}>
                      {player.rating} rating
                    </p>
                  </m.div>
                ))}
              </div>

              <div className="hidden gap-2 sm:grid sm:grid-cols-3 sm:items-end">
                {podium.map((player, index) => (
                <m.div
                  key={player.username}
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
                      {formatPercent(player.winRate)} WR
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <UserAvatar username={player.username} size="md" plain />
                    <p className="truncate text-lg font-semibold" title={player.username}>{player.username}</p>
                  </div>
                  <p
                    className={`mt-1 text-sm font-medium tabular-nums ${getRatingColor(
                      player.rating
                    )}`}
                  >
                    {player.rating} rating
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
                  <table className="w-full min-w-[720px]">
                    <thead>
                      <tr className="border-y border-border/80 text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="px-4 py-3">Rank</th>
                        <th className="px-4 py-3">Player</th>
                        <th className="px-4 py-3">Tier</th>
                        <th className="px-4 py-3 text-right">Rating</th>
                        <th className="px-4 py-3 text-right">Games</th>
                        <th className="px-4 py-3 text-right">Win Rate</th>
                      </tr>
                    </thead>

                    <tbody>
                      {leaderboard.map((player, index) => {
                        const badge = getRatingBadge(player.rating);

                        return (
                          <m.tr
                            key={player.username}
                            initial={{ opacity: 0, x: reduceMotion ? 0 : -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.2, delay: 0.1 + index * 0.03 }}
                            className={`border-b border-border/70 ${
                              player.rank <= 3 ? "bg-primary/5" : ""
                            }`}
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2 font-medium tabular-nums">
                                <span className="inline-flex h-5 w-5 items-center justify-center">
                                  {getRankIcon(player.rank)}
                                </span>
                                <span className="w-5 text-right">{player.rank}</span>
                              </div>
                            </td>

                            <td className="px-4 py-3">
                              <span className="inline-flex items-center gap-2 font-semibold">
                                <UserAvatar username={player.username} size="md" plain />
                                <span>{player.username}</span>
                              </span>
                            </td>

                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${badge.color}`}
                              >
                                {badge.label}
                              </span>
                            </td>

                            <td className="px-4 py-3 text-right">
                              <span
                                className={`text-base font-semibold tabular-nums ${getRatingColor(
                                  player.rating
                                )}`}
                              >
                                {player.rating}
                              </span>
                            </td>

                            <td className="px-4 py-3 text-right tabular-nums">{formatCount(player.gamesPlayed)}</td>
                            <td className="px-4 py-3 text-right font-medium tabular-nums">
                              {formatPercent(player.winRate)}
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
