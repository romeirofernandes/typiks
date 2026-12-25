import { page } from "@/lib/page";

/** Every page, each in a file of its own. */
export const Front = page(() => import("../front/Front"));
export const Ideas = page(() => import("../front/ideas/Ideas"));
export const JoinPage = page(() => import("./room/JoinPage"));
export const ChallengePage = page(() => import("./play/ChallengePage"));
export const SignedIn = page(() => import("../components/layout/signed-in"));
export const AppShell = page(() => import("../components/layout/app-shell"));
export const PlayPage = page(() => import("./play/PlayPage"));
export const LiveRacePage = page(() => import("./play/LiveRacePage"));
export const SoloRacePage = page(() => import("./play/SoloRacePage"));
export const DailyPage = page(() => import("./daily/DailyPage"));
export const DailyRacePage = page(() => import("./daily/DailyRacePage"));
export const FriendsPage = page(() => import("./friends/FriendsPage"));
export const RoomPage = page(() => import("./room/RoomPage"));
export const LeaderboardPage = page(() => import("./leaderboard/LeaderboardPage"));
export const ProfilePage = page(() => import("./profile/ProfilePage"));
export const HistoryChart = page(() => import("./profile/HistoryChart"));

/** What is drawn at an address, by how it starts. The first that fits; together.js at the top fetches the same. */
const DRAWN = [
  ["/play", SignedIn, AppShell, PlayPage],
  ["/daily", SignedIn, AppShell, DailyPage],
  ["/friends", SignedIn, AppShell, FriendsPage],
  ["/leaderboard", SignedIn, AppShell, LeaderboardPage],
  ["/profile", SignedIn, AppShell, ProfilePage],
  ["/room", SignedIn, AppShell, RoomPage],
  ["/ideas", Ideas],
  ["/join", JoinPage],
  ["/race/daily", SignedIn, DailyRacePage],
  ["/race/solo", SignedIn, SoloRacePage],
  ["/race", SignedIn, LiveRacePage],
  ["/c", ChallengePage],
];

/** Everything the page at this address is made of. */
export function loadPageAt(pathname) {
  const [, ...parts] = DRAWN.find(([start]) => pathname === start || pathname.startsWith(`${start}/`)) ?? ["/", Front];
  return Promise.all(parts.map((part) => part.load()));
}

/** The pages in the sidebar and what comes after them, to have ready before they are opened. */
export const loadTheRest = () => [PlayPage, DailyPage, FriendsPage, LeaderboardPage, ProfilePage, RoomPage, DailyRacePage, HistoryChart].map((part) => part.load());
