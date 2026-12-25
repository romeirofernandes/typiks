import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { usePreferences } from "@/hooks/usePreferences";
import { SoundProvider } from "@/lib/sound";
import { AuthProvider } from "@/context/AuthContext";
import { pages } from "@/pages/pages";

// toasts wait in their store until this is here, so the first page needn't
const Toaster = lazy(() => import("@/components/motion/animated-toast-stack").then((mod) => ({ default: mod.Toaster })));
const Front = lazy(() => import("./front/Front"));
const JoinLink = lazy(() => import("./pages/room/JoinPage"));
const SignedIn = lazy(() => import("./components/layout/signed-in"));
const AppShell = lazy(() => import("./components/layout/app-shell"));
const PlayPage = lazy(pages.play);
const LiveRacePage = lazy(() => import("./pages/play/LiveRacePage"));
const SoloRacePage = lazy(() => import("./pages/play/SoloRacePage"));
const PracticePage = lazy(() => import("./pages/play/SoloRacePage").then(({ PracticePage: Page }) => ({ default: Page })));
const ChallengePage = lazy(() => import("./pages/play/ChallengePage"));
const DailyPage = lazy(pages.daily);
const DailyRacePage = lazy(pages.dailyRace);
const Friends = lazy(pages.friends);
const RoomPage = lazy(pages.room);
const Leaderboard = lazy(pages.leaderboard);
const Profile = lazy(pages.profile);

/** Pages that are gone, for bookmarks and old links. */
const MOVED = ["/dashboard", "/start-game", "/bot-mode", "/freeplay", "/the-globe", "/game", "/game/waiting", "/create-room"];

export default function App() {
  const { sound, volume } = usePreferences();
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
            <Route path="/c/:runId" element={<ChallengePage />} />
            <Route path="/join/:code" element={<JoinLink />} />
            <Route element={<SignedIn />}>
              <Route path="/race/solo" element={<SoloRacePage />} />
              <Route path="/race/daily" element={<DailyRacePage />} />
              <Route path="/race/:gameId" element={<LiveRacePage />} />
              <Route path="/practice" element={<PracticePage />} />
              <Route element={<AppShell />}>
                <Route path="/play" element={<PlayPage />} />
                <Route path="/daily" element={<DailyPage />} />
                <Route path="/friends" element={<Friends />} />
                <Route path="/room/:code" element={<RoomPage />} />
                <Route path="/leaderboard" element={<Leaderboard />} />
                <Route path="/profile" element={<Profile />} />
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
