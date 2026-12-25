/** Every page behind the sidebar, each in a file of its own. */
export const pages = {
  play: () => import("./play/PlayPage"),
  daily: () => import("./daily/DailyPage"),
  friends: () => import("./friends/FriendsPage"),
  leaderboard: () => import("./leaderboard/LeaderboardPage"),
  profile: () => import("./profile/ProfilePage"),
  room: () => import("./room/RoomPage"),
  dailyRace: () => import("./daily/DailyRacePage"),
  chart: () => import("./profile/HistoryChart"),
};
