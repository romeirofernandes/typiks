import { SegmentedControl } from "@/components/ui/segmented-control";
import { usePreferences } from "@/hooks/usePreferences";
import { setPreferences } from "@/lib/player-preferences";
import { cn } from "@/lib/utils";
import { RIVAL_CURSORS } from "./looks";

const OPTIONS = Object.entries(RIVAL_CURSORS).map(([value, label]) => ({ value, label }));

/** For people who get distracted by the other one moving through their text. The race looks above it show what it does. */
export function RivalCursor({ className }) {
  const { rivalCursor } = usePreferences();
  return (
    <div className={cn("flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-3", className)}>
      <div>
        <p className="text-lg font-medium">Their cursor</p>
        <p className="text-pretty text-foreground/75">Make it faint or hide it if it distracts you</p>
      </div>
      <SegmentedControl k="T" aria-label="Their cursor" value={rivalCursor} onChange={(next) => setPreferences({ rivalCursor: next })} options={OPTIONS} className="w-full sm:w-96" />
    </div>
  );
}
