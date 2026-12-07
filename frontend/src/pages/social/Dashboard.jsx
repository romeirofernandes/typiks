import { useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { m } from "framer-motion";
import { enterAt } from "@/lib/ease";
import { useAuth } from "@/hooks/useAuth";
import { useStats } from "@/hooks/useStats";
import { useActivity } from "@/hooks/useActivity";
import { TextSkeleton } from "@/components/ui/skeleton";
import { useNavigate } from "react-router-dom";
import { TypeGraph } from "@/components/charts/TypeGraph";
import { RatingGrowthChart } from "@/components/charts/RatingGrowthChart";
import { PageHeader } from "@/components/layout/page-header";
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
  PlayLauncher,
  RankedHero,
  RatingGrowthHeader,
  StatStrip,
} from "./dashboard/DashboardSections";

const CONTRIBUTION_DAYS = 364; // 52 columns x 7 rows

export default function Dashboard() {
  const { state: { currentUser } } = useAuth();
  const navigate = useNavigate();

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
  // The real layout renders straight away; only values wait for data, so
  // nothing moves when it lands (and refetches never swap the page out).
  const statsPending = statsLoading && userStats === undefined;

  const greeting = getGreeting();
  const username = getDashboardUsername(userStats, currentUser);
  const quickStats = buildQuickStats(userStats);
  const rating = Number(userStats?.rating) || 800;

  const modeRows = useMemo(() => buildModeRows(userStats), [userStats]);

  return (
    <div className="flex min-h-full min-w-0 flex-col gap-4">
      <PageHeader
        eyebrow="Dashboard"
        title={
          <>
            {greeting},{" "}
            {statsPending && !currentUser?.displayName ? <TextSkeleton className="w-40" /> : username}
          </>
        }
      />

      <m.section
        {...enterAt(1)}
        className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]"
      >
        <RankedHero rating={rating} loading={statsPending} onPlay={() => navigate("/start-game")} />
        <PlayLauncher onNavigate={navigate} />
      </m.section>

      <m.section {...enterAt(2)}>
        <StatStrip stats={quickStats} loading={statsPending} />
      </m.section>

      <m.section
        {...enterAt(3)}
        className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
      >
        <ModeRatingsCard modeRows={modeRows} loading={statsPending} />

        <TypeGraph
          title="Type Graph"
          activityData={activityData}
          maxDailyCount={maxDailyCount}
          days={CONTRIBUTION_DAYS}
        />
      </m.section>

      <m.section
        {...enterAt(4)}
        className="flex min-h-80 min-w-0 flex-1 flex-col rounded-md border border-border/70 bg-card/30 p-3 sm:p-4"
      >
        <RatingGrowthHeader selectedMode={selectedMode} onSelectedModeChange={setSelectedMode} />

        <RatingGrowthChart points={ratingTrend} loading={ratingTrendQuery.isPending} />
      </m.section>
    </div>
  );
}
