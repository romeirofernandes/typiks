import { formatCount, formatPercent } from "@/lib/utils";

export const MODE_ORDER = [15, 30, 60];

export function getGreeting(now = new Date()) {
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  let greeting = "Good evening";
  if (currentHour < 12) greeting = "Good morning";
  else if (currentHour < 17 || (currentHour === 17 && currentMinute === 0)) greeting = "Good afternoon";
  return greeting;
}

export function getDashboardUsername(userStats, currentUser) {
  return (
    userStats?.username ||
    currentUser?.displayName ||
    currentUser?.email?.split("@")[0] ||
    "username"
  );
}

export function buildQuickStats(userStats) {
  return [
    {
      label: "Games Played",
      value: formatCount(userStats?.gamesPlayed),
    },
    {
      label: "Wins",
      value: formatCount(userStats?.gamesWon),
    },
    {
      label: "Win Rate",
      value: formatPercent(userStats?.winRate),
    },
    {
      label: "Losses",
      value: formatCount(Math.max(0, (userStats?.gamesPlayed || 0) - (userStats?.gamesWon || 0))),
    },
  ];
}

export function buildModeRows(userStats) {
  const byMode = new Map((userStats?.modeStats || []).map((mode) => [mode.modeSeconds, mode]));
  return MODE_ORDER.map((modeSeconds) => {
    const mode = byMode.get(modeSeconds);
    return {
      modeSeconds,
      rating: mode?.rating || 800,
      gamesPlayed: mode?.gamesPlayed || 0,
      averageScore: Number(mode?.averageScore || 0),
    };
  });
}
