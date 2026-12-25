import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { useHotkeys } from "@/hooks/useHotkeys";
import { usePreferences } from "@/hooks/usePreferences";
import { SoundProvider } from "@/lib/sound";
import { AuthProvider } from "@/context/AuthContext";
import {
  AppShell, ChallengePage, DailyPage, DailyRacePage, FriendsPage, Front, Ideas, JoinPage, LeaderboardPage, LiveRacePage, PlayPage, ProfilePage, RoomPage,
  SignedIn, SoloRacePage,
} from "@/pages/pages";

// toasts wait in their store until this is here, so the first page needn't
const Toaster = lazy(() => import("@/components/motion/animated-toast-stack").then((mod) => ({ default: mod.Toaster })));

/** Pages that are gone, for bookmarks and old links. */
const MOVED = ["/dashboard", "/start-game", "/bot-mode", "/freeplay", "/the-globe", "/game", "/game/waiting", "/create-room", "/practice"];

export default function App() {
  const { sound, volume } = usePreferences();
  useHotkeys();
  return (
    <SoundProvider enabled={sound} volume={volume}>
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={null}>
          <Routes>
            {/* one element for all four, so the machine carries over between them */}
            <Route element={<Front />}>
              <Route path="/" element={null} />
              <Route path="/signup" element={null} />
              <Route path="/signin" element={null} />
              <Route path="/forgot-password" element={null} />
            </Route>
            <Route path="/ideas/:n?" element={<Ideas />} />
            <Route path="/c/:runId" element={<ChallengePage />} />
            <Route path="/join/:code" element={<JoinPage />} />
            <Route element={<SignedIn />}>
              <Route path="/race/solo" element={<SoloRacePage />} />
              <Route path="/race/daily" element={<DailyRacePage />} />
              <Route path="/race/:gameId" element={<LiveRacePage />} />
              <Route element={<AppShell />}>
                <Route path="/play" element={<PlayPage />} />
                <Route path="/daily" element={<DailyPage />} />
                <Route path="/friends" element={<FriendsPage />} />
                <Route path="/room/:code" element={<RoomPage />} />
                <Route path="/leaderboard" element={<LeaderboardPage />} />
                <Route path="/profile" element={<ProfilePage />} />
              </Route>
            </Route>
            {MOVED.map((path) => <Route key={path} path={path} element={<Navigate to="/play" replace />} />)}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        <Suspense fallback={null}>
          <Toaster offset={{ bottom: "var(--toast-lift)" }} mobileOffset={{ bottom: "var(--toast-lift)" }} />
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
    </SoundProvider>
  );
}
