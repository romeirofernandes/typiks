import { TextSkeleton } from "@/components/ui/skeleton";
import { formatCountWithNoun } from "@/lib/utils";
import { MODE_ORDER } from "./dashboard-utils";

export function QuickStatCard({ stat, loading = false }) {
  return (
    <div className="rounded-md border border-border/70 bg-card/30 p-3 sm:p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{stat.label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums sm:text-3xl">
        {loading ? <TextSkeleton className="w-16" /> : stat.value}
      </p>
    </div>
  );
}

function ModeRatingRow({ mode, loading }) {
  const rating = loading ? <TextSkeleton className="w-8" /> : mode.rating;
  const games = loading ? <TextSkeleton className="w-14" /> : formatCountWithNoun(mode.gamesPlayed, "game");
  const average = loading ? <TextSkeleton className="w-12" /> : `avg ${mode.averageScore.toFixed(1)}`;
  return (
    <div className="rounded border border-border/70 bg-background/60 px-3 py-2">
      <div className="grid grid-cols-2 gap-2 text-xs @md:hidden">
        <div className="flex flex-col gap-1">
          <span className="font-mono tabular-nums text-muted-foreground">{mode.modeSeconds}s</span>
          <span className="font-mono tabular-nums">{rating}</span>
        </div>
        <div className="flex flex-col gap-1 text-muted-foreground">
          <span className="font-mono tabular-nums">{games}</span>
          <span className="font-mono tabular-nums">{average}</span>
        </div>
      </div>
      <div className="hidden grid-cols-[56px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 text-sm @md:grid">
        <span className="font-mono tabular-nums text-muted-foreground">{mode.modeSeconds}s</span>
        <span className="font-mono tabular-nums">{rating}</span>
        <span className="font-mono tabular-nums text-muted-foreground">{games}</span>
        <span className="font-mono tabular-nums text-muted-foreground">{average}</span>
      </div>
    </div>
  );
}

export function ModeRatingsCard({ modeRows, loading = false }) {
  return (
    <div className="@container min-w-0 rounded-md border border-border/70 bg-card/30 p-3 sm:p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Mode Ratings</p>
      </div>

      <div className="mt-3 space-y-2">
        {modeRows.map((mode) => (
          <ModeRatingRow key={mode.modeSeconds} mode={mode} loading={loading} />
        ))}
      </div>
    </div>
  );
}

export function RatingGrowthHeader({ selectedMode, onSelectedModeChange }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Rating Growth</p>
      <label className="flex items-center gap-2 text-xs uppercase tracking-[0.12em] text-muted-foreground">
        Mode
        <select
          className="rounded border border-border bg-background px-2 py-1 pointer-coarse:h-11 text-base text-foreground pointer-fine:text-xs"
          value={selectedMode}
          onChange={(event) => onSelectedModeChange(Number(event.target.value))}
        >
          {MODE_ORDER.map((mode) => (
            <option key={mode} value={mode}>{mode}s</option>
          ))}
        </select>
      </label>
    </div>
  );
}
