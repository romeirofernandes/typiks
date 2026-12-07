import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { m } from "framer-motion";
import { enterAt } from "@/lib/ease";
import { PageHeader } from "@/components/layout/page-header";
import { TextSkeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/ui/user-avatar";
import { getTierByRating } from "@/lib/player-meta";
import { apiFetch } from "@/lib/api-client";
import { leaderboardKeys } from "@/lib/query-keys";
import { formatCount, formatPercent } from "@/lib/utils";
import { getRatingColor } from "@/pages/game/ranked/rating-color";

// top three get a numbered chip: lime fill, ink fill, outline. Reads in both
// themes, unlike three shades of green trophy
const RANK_CHIP = {
  1: "bg-primary text-primary-foreground border-primary",
  2: "bg-foreground text-background border-foreground",
  3: "bg-transparent text-foreground border-foreground/40",
};

function RankChip({ rank, className = "" }) {
  const tone = RANK_CHIP[rank] ?? "border-transparent text-muted-foreground";
  return (
    <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-sm border px-1 text-xs font-semibold tabular-nums ${tone} ${className}`}>
      {rank}
    </span>
  );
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

  return (
    <div className="text-foreground">
      <div className="space-y-4">
        <PageHeader
          eyebrow="Season Ranking"
          title="Leaderboard"
          description="The ten highest rated typists right now. Ratings move after every ranked match."
        />

        {podium.length > 0 ? (
          <m.div {...enterAt(1)} className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
            {podium.map((player) => (
              <div
                key={player.rank}
                className={`relative flex flex-col overflow-hidden rounded-md border bg-card ${
                  player.rank === 1
                    ? "order-first border-primary/70 sm:order-none sm:col-start-2"
                    : player.rank === 2
                      ? "border-border sm:col-start-1"
                      : "border-border sm:col-start-3"
                } sm:row-start-1`}
              >
                <div className="flex items-center justify-between gap-2 px-4 pt-4">
                  <RankChip rank={player.rank} />
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {value(formatPercent(player.winRate), "w-8")} WR
                  </span>
                </div>
                <div className={`flex min-w-0 items-center gap-3 px-4 ${player.rank === 1 ? "pt-5 sm:pt-8" : "pt-4"}`}>
                  {loading ? <AvatarSkeleton /> : <UserAvatar username={player.username} size={player.rank === 1 ? "lg" : "md"} plain />}
                  <p className="min-w-0 truncate text-lg font-semibold" title={player.username}>{value(player.username, "w-28")}</p>
                </div>
                <div className="mt-auto flex items-end justify-between gap-3 px-4 pb-4 pt-4">
                  <p className="font-sans text-3xl font-semibold leading-none tabular-nums">
                    {value(player.rating, "w-[4ch]")}
                  </p>
                  <span className="pb-0.5 text-xs text-muted-foreground tabular-nums">
                    {value(formatCount(player.gamesPlayed), "w-6")} games
                  </span>
                </div>
                {/* plinth: the podium step, tallest for first */}
                <div
                  aria-hidden="true"
                  className={`hidden border-t sm:block ${
                    player.rank === 1 ? "h-10 border-primary/50 bg-primary" : player.rank === 2 ? "h-6 border-border bg-foreground/15" : "h-3 border-border bg-foreground/[0.07]"
                  }`}
                />
              </div>
            ))}
          </m.div>
        ) : null}

        <m.div {...enterAt(2)}>
          <div className="overflow-hidden rounded-md border border-border bg-card">
            <div>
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
                      <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                        <th className="w-14 px-3 py-3 sm:w-16 sm:px-4">Rank</th>
                        <th className="px-3 py-3 sm:px-4">Player</th>
                        <th className="hidden w-32 px-4 py-3 md:table-cell">Tier</th>
                        <th className="w-20 px-3 py-3 text-right sm:w-24 sm:px-4">Rating</th>
                        <th className="hidden w-24 px-4 py-3 text-right lg:table-cell">Games</th>
                        <th className="hidden w-28 px-4 py-3 text-right sm:table-cell">Win Rate</th>
                      </tr>
                    </thead>

                    <tbody>
                      {leaderboard.map((player) => {
                        const badge = getRatingBadge(player.rating);

                        return (
                          <tr
                            key={player.rank}
                            className="border-b border-border/70 last:border-b-0"
                          >
                            <td className="px-3 py-3 sm:px-4">
                              <RankChip rank={player.rank} />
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
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </m.div>

      </div>
    </div>
  );
};

export default Leaderboard;
