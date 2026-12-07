import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Award01Icon,
  BotIcon,
  Moon02Icon,
  Sun03Icon,
  UserGroupIcon,
  KeyboardIcon,
  ArrowRight01Icon,
} from "hugeicons-react";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { usePlatformStats } from "@/hooks/useStats";
import { apiFetch } from "@/lib/api-client";
import { leaderboardKeys } from "@/lib/query-keys";
import { Button } from "@/components/ui/button";
import { Keyboard } from "@/components/ui/keyboard";
import CountUp from "@/components/CountUp";
import DecryptedText from "@/components/DecryptedText";
import ShinyText from "@/components/ShinyText";
import SpotlightCard from "@/components/SpotlightCard";
import Magnet from "@/components/Magnet";
import TestimonialsMarqueeSection from "@/components/landing/TestimonialsMarqueeSection";

const MODES = [
  {
    icon: <Award01Icon size={22} />,
    title: "Ranked 1v1",
    body: "Get matched against someone near your rating. 15, 30 or 60 seconds, a separate rating for each.",
    tag: "elo",
    span: "md:col-span-2",
  },
  {
    icon: <UserGroupIcon size={22} />,
    title: "Private rooms",
    body: "Up to 8 friends, free-for-all or co-op teams. One link and everyone's in.",
    tag: "invite link",
    span: "",
  },
  {
    icon: <BotIcon size={22} />,
    title: "Bot mode",
    body: "Warm up against a bot. Pick a difficulty and try to beat it.",
    tag: "solo",
    span: "",
  },
  {
    icon: <KeyboardIcon size={22} />,
    title: "Free play",
    body: "No opponent, no rating. Timed or word-count sessions, just you and the keys.",
    tag: "practice",
    span: "md:col-span-2",
  },
];

const STEPS = [
  { n: "01", title: "Queue up", body: "Pick a mode and a length. Matchmaking finds you a rival in seconds." },
  { n: "02", title: "Race", body: "Same words, same clock. Watch their progress live as you type." },
  { n: "03", title: "Climb", body: "Wins move your rating. Every race lands on your profile and the board." },
];

/** Keycap mark (logo direction "Keycap"), drawn inline so it follows the theme. */
function KeycapMark({ className = "" }) {
  return (
    <svg viewBox="3 3 42 42" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M12 3H36C40.97 3 45 7.03 45 12V36C45 40.97 40.97 45 36 45H12C7.03 45 3 40.97 3 36V12C3 7.03 7.03 3 12 3ZM15 8C12.24 8 10 10.24 10 13V28C10 30.76 12.24 33 15 33H33C35.76 33 38 30.76 38 28V13C38 10.24 35.76 8 33 8Z"
      />
    </svg>
  );
}

function Nav({ currentUser, theme, toggleTheme }) {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/v2" className="flex items-center gap-2 font-semibold tracking-tight">
          <KeycapMark className="size-6 text-foreground" />
          typiks
        </Link>
        <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
          <a href="#modes" className="transition-colors hover:text-foreground">Modes</a>
          <a href="#how" className="transition-colors hover:text-foreground">How it works</a>
          <a href="#board" className="transition-colors hover:text-foreground">Leaderboard</a>
        </nav>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === "light" ? <Moon02Icon size={18} /> : <Sun03Icon size={18} />}
          </Button>
          <Button asChild size="sm">
            <Link to={currentUser ? "/dashboard" : "/signup"}>Play now</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

function Hero({ currentUser, stats }) {
  return (
    <section className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden px-4 pb-12 pt-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-24 -z-10 h-[28rem] w-[56rem] -translate-x-1/2 rounded-full bg-primary/25 blur-3xl dark:bg-primary/15"
      />
      <div className="mb-6 whitespace-nowrap rounded-full border border-border/70 bg-card/60 px-4 py-1.5 font-mono text-xs backdrop-blur">
        <ShinyText text="ranked 1v1 · rooms · free play" speed={3} color="var(--muted-foreground)" shineColor="var(--foreground)" />
      </div>

      <h1 className="max-w-4xl text-balance text-center text-5xl font-bold leading-[1.02] tracking-tighter sm:text-7xl md:text-8xl">
        <DecryptedText text="Type fast." animateOn="view" sequential speed={40} revealDirection="start" />
        <br />
        <span className="text-muted-foreground">
          <DecryptedText text="Race friends." animateOn="view" sequential speed={40} revealDirection="start" />
        </span>
      </h1>

      <p className="mt-6 max-w-xl text-balance text-center text-base text-muted-foreground sm:text-lg">
        Real-time typing races against real people. Same words, same clock, one winner.
      </p>

      <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row">
        <Magnet padding={60} magnetStrength={4}>
          <Button asChild size="lg" className="h-12 px-8 text-base">
            <Link to={currentUser ? "/dashboard" : "/signup"}>
              Start racing <ArrowRight01Icon size={18} />
            </Link>
          </Button>
        </Magnet>
        <Button asChild variant="secondary" size="lg" className="h-12 px-8 text-base">
          <Link to={currentUser ? "/freeplay" : "/signin"}>Practice solo</Link>
        </Button>
      </div>

      {stats?.totalGames > 0 ? (
        <dl className="mt-14 grid grid-cols-2 divide-x divide-border/70 rounded-2xl border border-border/70 bg-card/60 backdrop-blur">
          <div className="px-8 py-4 text-center">
            <dt className="font-mono text-xs uppercase tracking-widest text-muted-foreground">races played</dt>
            <dd className="mt-1 text-3xl font-bold tabular-nums">
              <CountUp to={stats.totalGames} separator="," />
            </dd>
          </div>
          <div className="px-8 py-4 text-center">
            <dt className="font-mono text-xs uppercase tracking-widest text-muted-foreground">typists</dt>
            <dd className="mt-1 text-3xl font-bold tabular-nums">
              <CountUp to={stats.totalUsers} separator="," />
            </dd>
          </div>
        </dl>
      ) : null}

      <div className="mx-auto mt-14 w-full max-w-5xl">
        <Keyboard size="lg" theme="typiks" options={{ sound: true, haptics: true, nativeBehavior: true }} />
      </div>
    </section>
  );
}

function Modes({ theme }) {
  return (
    <section id="modes" className="scroll-mt-20 px-4 py-24">
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">modes</p>
        <h2 className="mt-3 max-w-2xl text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
          Four ways to play, one keyboard.
        </h2>
        <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
          {MODES.map(({ icon, title, body, tag, span }) => (
            <SpotlightCard
              key={title}
              theme={theme === "dark" ? "dark" : "light"}
              className={`rounded-3xl border border-border/70 bg-card/60 p-8 ${span}`}
            >
              <div className="flex items-start justify-between">
                <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
                  {icon}
                </span>
                <span className="rounded-full border border-border/70 px-3 py-1 font-mono text-xs text-muted-foreground">
                  {tag}
                </span>
              </div>
              <h3 className="mt-8 text-2xl font-semibold tracking-tight">{title}</h3>
              <p className="mt-2 max-w-md text-muted-foreground">{body}</p>
            </SpotlightCard>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-20 border-y border-border/60 bg-card/40 px-4 py-24">
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">how it works</p>
        <h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">From queue to podium in a minute.</h2>
        <ol className="mt-12 grid grid-cols-1 gap-10 md:grid-cols-3">
          {STEPS.map((step) => (
            <li key={step.n} className="border-t border-foreground/80 pt-6">
              <span className="font-mono text-sm text-muted-foreground">{step.n}</span>
              <h3 className="mt-3 text-xl font-semibold">{step.title}</h3>
              <p className="mt-2 text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Board() {
  const { data, isLoading } = useQuery({
    queryKey: [...leaderboardKeys.top(), "landing"],
    queryFn: () => apiFetch("/api/users/leaderboard/top").then((res) => res.data),
    staleTime: 60 * 1000,
  });
  const rows = (data?.leaderboard ?? []).slice(0, 5);

  return (
    <section id="board" className="scroll-mt-20 px-4 py-24">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 md:grid-cols-2">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">leaderboard</p>
          <h2 className="mt-3 text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
            Somebody&apos;s on top. It could be you.
          </h2>
          <p className="mt-4 max-w-md text-muted-foreground">
            Ranked wins move your rating. The best rating across your modes puts you on the board.
          </p>
        </div>
        <div className="overflow-hidden rounded-3xl border border-border/70 bg-card/60">
          {isLoading
            ? Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="h-16 animate-pulse border-b border-border/60 last:border-0" />
              ))
            : rows.map((row) => (
                <div
                  key={row.rank}
                  className="flex items-center gap-4 border-b border-border/60 px-6 py-4 last:border-0"
                >
                  <span
                    className={`grid size-8 place-items-center rounded-lg font-mono text-sm font-semibold ${
                      row.rank === 1 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {row.rank}
                  </span>
                  <span className="flex-1 truncate font-medium">{row.username}</span>
                  <span className="font-mono text-sm text-muted-foreground">{row.winRate}% wins</span>
                  <span className="w-14 text-right font-mono font-semibold tabular-nums">{row.rating}</span>
                </div>
              ))}
        </div>
      </div>
    </section>
  );
}

function FinalCta({ currentUser }) {
  return (
    <section className="px-4 pb-24">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-primary px-8 py-20 text-center text-primary-foreground">
        <KeycapMark className="pointer-events-none absolute -right-10 -top-10 size-64 rotate-12 opacity-10" />
        <h2 className="text-balance text-4xl font-bold tracking-tighter sm:text-6xl">Your fingers are warmed up.</h2>
        <p className="mx-auto mt-4 max-w-md text-primary-foreground/70">Free to play. Guests welcome, no sign-up needed to join a room.</p>
        <Button asChild size="lg" variant="secondary" className="mt-10 h-12 bg-foreground px-8 text-base text-background hover:bg-foreground/90">
          <Link to={currentUser ? "/dashboard" : "/signup"}>Play now</Link>
        </Button>
      </div>
    </section>
  );
}

export default function LandingV2() {
  const {
    state: { currentUser },
  } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { data: stats } = usePlatformStats();

  return (
    <div className="min-h-svh overflow-x-hidden bg-background text-foreground [font-family:var(--font-sans)]">
      <Nav currentUser={currentUser} theme={theme} toggleTheme={toggleTheme} />
      <main>
        <Hero currentUser={currentUser} stats={stats} />
        <Modes theme={theme} />
        <HowItWorks />
        <Board />
        <TestimonialsMarqueeSection />
        <FinalCta currentUser={currentUser} />
      </main>
      <footer className="border-t border-border/60 px-4 py-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between font-mono text-xs text-muted-foreground">
          <span className="flex items-center gap-2">
            <KeycapMark className="size-4" /> typiks
          </span>
          <span>© {new Date().getFullYear()}</span>
        </div>
      </footer>
    </div>
  );
}
