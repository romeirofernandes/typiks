import { useMemo } from "react";
import {
  ArrowRight01Icon,
  BotIcon,
  GameController01Icon,
  RankingIcon,
  UserMultipleIcon,
} from "hugeicons-react";
import { ShaderBackground } from "@/components/backgrounds/shader-background";
import { asciiTextPiece } from "@/components/backgrounds/pieces";
import { NumberRoll } from "@/components/motion/number-roll";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextSkeleton } from "@/components/ui/skeleton";
import { useIsDark } from "@/hooks/useIsDark";
import { getTierProgress } from "@/lib/player-meta";
import { formatCount } from "@/lib/utils";
import { MODE_ORDER } from "./dashboard-utils";

// The one loud thing on the page: your rating, your tier as ASCII art, and
// the button that moves it.
export function RankedHero({ rating, loading, onPlay }) {
  const isDark = useIsDark();
  const { currentTier, nextTier, tierProgressPercent } = getTierProgress(rating);
  const piece = useMemo(
    () => asciiTextPiece(isDark, { text: currentTier.label.toUpperCase(), cell: 4, fit: 0.8, haze: 0.4 }),
    [isDark, currentTier.label]
  );

  return (
    <div className="relative flex min-w-0 flex-col overflow-hidden rounded-md border border-border bg-card sm:flex-row">
      <div className="relative order-first h-28 shrink-0 border-b border-border sm:order-last sm:h-auto sm:w-[44%] sm:border-b-0 sm:border-l">
        <ShaderBackground piece={piece} speed={0.6} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-5 p-4 sm:p-5">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Global rating</p>
          <p className="mt-2 font-sans text-5xl font-semibold leading-none sm:text-6xl">
            {loading ? <TextSkeleton className="w-[3ch]" /> : <NumberRoll value={rating} />}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className={`rounded-sm border px-1.5 py-0.5 font-medium ${currentTier.color}`}>{currentTier.label}</span>
            <span className="text-muted-foreground tabular-nums">
              {nextTier ? `${Math.max(0, nextTier.min - rating)} to ${nextTier.label}` : "Top tier"}
            </span>
          </div>
          <div className="mt-2 h-1 w-full max-w-64 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <div
              className="h-full w-full origin-left bg-brand transition-transform duration-300 ease-out"
              style={{ transform: `scaleX(${tierProgressPercent / 100})` }}
            />
          </div>
        </div>

        <Button size="lg" onClick={onPlay} className="h-11 w-full gap-2 sm:w-fit">
          Play ranked
          <ArrowRight01Icon size={16} />
        </Button>
      </div>
    </div>
  );
}

const LAUNCH_ITEMS = [
  { to: "/create-room", label: "Friendly room", hint: "Invite friends, no rating on the line", icon: UserMultipleIcon },
  { to: "/bot-mode", label: "Bot mode", hint: "Race a pace you pick", icon: BotIcon },
  { to: "/freeplay", label: "Free play", hint: "Warm up, no clock pressure", icon: GameController01Icon },
  { to: "/leaderboard", label: "Leaderboard", hint: "See who's on top this season", icon: RankingIcon },
];

export function PlayLauncher({ onNavigate }) {
  return (
    <nav aria-label="Other modes" className="flex min-w-0 flex-col divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
      {LAUNCH_ITEMS.map(({ to, label, hint, icon }) => {
        const Icon = icon;
        return (
        <button
          key={to}
          type="button"
          onClick={() => onNavigate(to)}
          className="group flex min-h-14 flex-1 items-center gap-3 px-4 py-2.5 text-left outline-none transition-colors duration-150 hover:bg-muted/60 focus-visible:bg-muted/60 active:bg-muted"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-sm border border-border bg-background text-muted-foreground transition-colors group-hover:text-foreground">
            <Icon size={16} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">{label}</span>
            <span className="block truncate text-xs text-muted-foreground">{hint}</span>
          </span>
          <ArrowRight01Icon
            size={16}
            className="shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-hover:translate-x-0.5 group-hover:text-foreground"
          />
        </button>
        );
      })}
    </nav>
  );
}

// One bordered strip, cells split by hairlines (gap-px over a border-coloured
// fill) instead of four floating boxes
export function StatStrip({ stats, loading = false }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border lg:grid-cols-4">
      {stats.map((stat) => (
        <div key={stat.label} className="min-w-0 bg-card px-4 py-3">
          <dt className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{stat.label}</dt>
          <dd className="mt-1.5 text-2xl font-semibold leading-tight">
            {loading ? <TextSkeleton className="w-16" /> : <NumberRoll value={stat.value} />}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ModeRatingsCard({ modeRows, loading = false }) {
  const value = (content, width) => (loading ? <TextSkeleton className={width} /> : content);
  return (
    <div className="min-w-0 rounded-md border border-border/70 bg-card/30 p-3 sm:p-4">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Mode Ratings</p>

      <table className="mt-3 w-full table-fixed text-sm">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
            <th className="w-14 pb-2 font-normal">Mode</th>
            <th className="pb-2 font-normal">Rating</th>
            <th className="pb-2 text-right font-normal">Games</th>
            <th className="pb-2 text-right font-normal">Avg</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70 border-t border-border/70 tabular-nums">
          {modeRows.map((mode) => (
            <tr key={mode.modeSeconds}>
              <td className="py-2.5 text-muted-foreground">{mode.modeSeconds}s</td>
              <td className="py-2.5 text-base font-semibold">{value(mode.rating, "w-[4ch]")}</td>
              <td className="py-2.5 text-right text-muted-foreground">
                {value(formatCount(mode.gamesPlayed), "w-6")}
              </td>
              <td className="py-2.5 text-right text-muted-foreground">{value(mode.averageScore.toFixed(1), "w-8")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const MODE_OPTIONS = MODE_ORDER.map((mode) => ({ value: mode, label: `${mode}s` }));

export function RatingGrowthHeader({ selectedMode, onSelectedModeChange }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Rating Growth</p>
      <SegmentedControl
        aria-label="Rating growth mode"
        value={selectedMode}
        onChange={onSelectedModeChange}
        options={MODE_OPTIONS}
        className="w-44"
        segmentClassName="h-7 text-xs pointer-coarse:h-9"
      />
    </div>
  );
}
