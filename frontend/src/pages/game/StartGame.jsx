import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { m, useReducedMotion } from "framer-motion";
import { useStats } from "@/hooks/useStats";
import { Skeleton } from "@/components/ui/skeleton";
import { ShaderBackground } from "@/components/backgrounds/shader-background";
import { useIsDark } from "@/hooks/useIsDark";
import { asciiTextPiece } from "@/components/backgrounds/pieces";
import { EASE_OUT } from "@/lib/ease";
import { cn } from "@/lib/utils";

const RANKED_MODES = [
  { seconds: 15, name: "Sprint", blurb: "One breath. No room for typos.", speed: 1.8 },
  { seconds: 30, name: "Classic", blurb: "The standard race. Pace and accuracy.", speed: 1.1 },
  { seconds: 60, name: "Endurance", blurb: "Hold your speed for a full minute.", speed: 0.6 },
];

const DEFAULT_RATING = 800;

function useModeStats(stats) {
  return useMemo(() => {
    const byMode = new Map((stats?.modeStats || []).map((entry) => [entry.modeSeconds, entry]));
    return Object.fromEntries(
      RANKED_MODES.map(({ seconds }) => {
        const entry = byMode.get(seconds);
        return [
          seconds,
          {
            rating: entry?.rating || DEFAULT_RATING,
            gamesPlayed: entry?.gamesPlayed || 0,
            averageScore: Number(entry?.averageScore || 0),
          },
        ];
      })
    );
  }, [stats]);
}

export default function StartGame() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const { stats, loading } = useStats();
  const modeStats = useModeStats(stats);

  const start = (seconds) =>
    navigate("/game", { state: { fromDashboard: true, modeSeconds: seconds } });

  // 1 / 2 / 3 queue a mode straight from the keyboard
  useEffect(() => {
    const onKey = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, [contenteditable]")) return;
      const mode = RANKED_MODES[Number(event.key) - 1];
      if (mode) navigate("/game", { state: { fromDashboard: true, modeSeconds: mode.seconds } });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  return (
    <div className="flex min-h-full min-w-0 flex-col">
      <header className="border-b border-border/70 pb-4">
        <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">Ranked Match</p>
        <h1 className="mt-2 text-2xl font-semibold [font-family:var(--font-sans)] sm:text-3xl">Choose your mode</h1>
        <p className="mt-1 text-pretty text-sm text-muted-foreground">
          Each timer keeps its own rating and average.<span className="pointer-coarse:hidden"> Press <Kbd>1</Kbd> <Kbd>2</Kbd> <Kbd>3</Kbd> to jump in.</span>
        </p>
      </header>

      <div className="mt-6 grid min-h-0 flex-1 grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
        {RANKED_MODES.map((mode, index) => (
          <ModeCard
            key={mode.seconds}
            mode={mode}
            index={index}
            stats={modeStats[mode.seconds]}
            loading={loading}
            reduceMotion={reduceMotion}
            onStart={() => start(mode.seconds)}
          />
        ))}
      </div>
    </div>
  );
}

function Kbd({ children }) {
  return (
    <kbd className="inline-grid h-5 min-w-5 place-items-center rounded-sm border border-border bg-muted px-1 font-mono text-[11px] text-foreground">
      {children}
    </kbd>
  );
}

function ModeCard({ mode, index, stats, loading, reduceMotion, onStart }) {
  const isDark = useIsDark();
  const [hot, setHot] = useState(false);
  const piece = useMemo(
    () => asciiTextPiece(isDark, { text: String(mode.seconds), cell: 8, fit: 0.78, haze: 0.5 }),
    [isDark, mode.seconds]
  );

  return (
    <m.button
      type="button"
      onClick={onStart}
      onPointerEnter={() => setHot(true)}
      onPointerLeave={() => setHot(false)}
      onFocus={() => setHot(true)}
      onBlur={() => setHot(false)}
      aria-label={`Start ${mode.seconds} second ranked match`}
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: index * 0.05, ease: EASE_OUT }}
      className={cn(
        "group relative flex min-h-0 cursor-pointer flex-col overflow-hidden rounded-md border border-border bg-card text-left outline-none",
        // tailwind v4 scale-* is the `scale` property, so that's what transitions (not transform)
        "transition-[border-color,scale] duration-150 ease-out active:scale-[0.985]",
        "hover:border-primary/70 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/40"
      )}
    >
      <div className="relative h-36 shrink-0 border-b border-border sm:h-44 md:h-auto md:min-h-48 md:flex-1">
        <ShaderBackground piece={piece} speed={hot ? mode.speed * 2.2 : mode.speed} />
        <span className="absolute right-3 top-3 pointer-coarse:hidden">
          <Kbd>{index + 1}</Kbd>
        </span>
      </div>

      <div className="flex flex-col gap-4 p-4">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold [font-family:var(--font-sans)]">{mode.name}</h2>
            <span className="shrink-0 font-mono text-xs text-muted-foreground transition-colors group-hover:text-foreground">
              Queue <span aria-hidden="true">↵</span>
            </span>
          </div>
          {/* Two lines reserved so all three art panels end at the same height */}
          <p className="mt-1 min-h-[2lh] text-pretty text-sm text-muted-foreground">{mode.blurb}</p>
        </div>

        <dl className="grid grid-cols-3 divide-x divide-border rounded-sm border border-border">
          <Stat label="Rating" value={stats.rating} loading={loading} />
          <Stat label="Avg" value={stats.averageScore.toFixed(1)} loading={loading} />
          <Stat label="Games" value={stats.gamesPlayed} loading={loading} />
        </dl>
      </div>
    </m.button>
  );
}

function Stat({ label, value, loading }) {
  return (
    <div className="min-w-0 px-3 py-2">
      <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-1 h-5 text-base font-semibold leading-5 tabular-nums">
        {loading ? <Skeleton className="mt-0.5 h-4 w-10" /> : value}
      </dd>
    </div>
  );
}
