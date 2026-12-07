import { useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { m, useReducedMotion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { useStats } from "@/hooks/useStats";
import { useActivity } from "@/hooks/useActivity";
import { Button } from "@/components/ui/button";
import { TextSkeleton } from "@/components/ui/skeleton";
import { useNavigate } from "react-router-dom";
import { TypeGraph } from "@/components/charts/TypeGraph";
import { RatingGrowthChart } from "@/components/charts/RatingGrowthChart";
import { apiFetch } from "@/lib/api-client";
import { userKeys } from "@/lib/query-keys";
import {
  buildModeRows,
  buildQuickStats,
  getDashboardUsername,
  getGreeting,
} from "./dashboard/dashboard-utils";
import {
  ModeRatingsCard,
  QuickStatCard,
  RatingGrowthHeader,
} from "./dashboard/DashboardSections";

const CONTRIBUTION_DAYS = 364; // 52 columns x 7 rows
const TYPEGRAPH_REDUCED_DAYS = 0;

export default function Dashboard() {
  const { state: { currentUser } } = useAuth();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const { stats: userStats, loading: statsLoading } = useStats();
  const { activity: activityData, maxCount: maxDailyCount } = useActivity(CONTRIBUTION_DAYS);
  const [selectedMode, setSelectedMode] = useState(15);

  const ratingTrendQuery = useQuery({
    queryKey: userKeys.ratingTrend(currentUser?.uid, selectedMode),
    queryFn: () =>
      apiFetch(
        currentUser,
        `/api/users/${currentUser.uid}/rating-trend?modeSeconds=${selectedMode}&limit=120`
      ).then(({ data }) => data.points || []),
    enabled: Boolean(currentUser),
    staleTime: 60 * 1000,
    // switching mode keeps the current line up until the next one lands
    placeholderData: keepPreviousData,
  });

  const ratingTrend = ratingTrendQuery.data ?? [];
  const typeGraphDays = Math.max(28, CONTRIBUTION_DAYS - TYPEGRAPH_REDUCED_DAYS);
  // The real layout renders straight away; only values wait for data, so
  // nothing moves when it lands (and refetches never swap the page out).
  const statsPending = statsLoading && userStats === undefined;

  const greeting = getGreeting();
  const username = getDashboardUsername(userStats, currentUser);
  const quickStats = buildQuickStats(userStats);

  const modeRows = useMemo(() => buildModeRows(userStats), [userStats]);

  return (
    <m.div
      initial={{ opacity: 0, y: reduceMotion ? 0 : -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="flex min-h-full min-w-0 flex-col gap-4 xl:h-full"
    >
      <m.header
        initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.06 }}
        className="border-b border-border/70 pb-4"
      >
        <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">Dashboard</p>
        <h1 className="mt-2 text-2xl font-semibold wrap-anywhere sm:text-3xl">{greeting},{" "}
          {statsPending && !currentUser?.displayName ? <TextSkeleton className="w-40" /> : username}
        </h1>
      </m.header>

      <m.section
        initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.12 }}
        className="grid gap-3 md:grid-cols-3"
      >
        <Button className="h-14 text-sm sm:h-16 sm:text-base" onClick={() => navigate("/start-game")}>Start Ranked Match</Button>
        <Button variant="outline" className="h-14 text-sm sm:h-16 sm:text-base" onClick={() => navigate("/create-room")}>Create Friendly Room</Button>
        <Button variant="secondary" className="h-14 text-sm sm:h-16 sm:text-base" onClick={() => navigate("/leaderboard")}>Open Leaderboard</Button>
      </m.section>

      <m.section
        initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.18 }}
        className="grid gap-3 min-[360px]:grid-cols-2 xl:grid-cols-4"
      >
        {quickStats.map((stat) => (
          <QuickStatCard key={stat.label} stat={stat} loading={statsPending} />
        ))}
      </m.section>

      <m.section
        initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.24 }}
        className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1.95fr)]"
      >
        <ModeRatingsCard modeRows={modeRows} loading={statsPending} />

        <TypeGraph
          title="Type Graph"
          activityData={activityData}
          maxDailyCount={maxDailyCount}
          days={typeGraphDays}
        />
      </m.section>

      <m.section
        initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.3 }}
        className="flex min-w-0 flex-1 flex-col rounded-md border border-border/70 bg-card/30 p-3 sm:p-4 xl:min-h-0"
      >
        <RatingGrowthHeader selectedMode={selectedMode} onSelectedModeChange={setSelectedMode} />

        <RatingGrowthChart points={ratingTrend} loading={ratingTrendQuery.isPending} />
      </m.section>
    </m.div>
  );
}
