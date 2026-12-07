import { cn } from "@/lib/utils";

// Top three get a numbered chip: lime fill, ink fill, outline. Reads in both
// themes, unlike three shades of green trophy.
const RANK_CHIP = {
  1: "bg-primary text-primary-foreground border-primary",
  2: "bg-foreground text-background border-foreground",
  3: "bg-transparent text-foreground border-foreground/40",
};

export function RankChip({ rank, className }) {
  const tone = RANK_CHIP[rank] ?? "border-transparent text-muted-foreground";
  return (
    <span className={cn("inline-flex h-6 min-w-6 items-center justify-center rounded-sm border px-1 text-xs font-semibold tabular-nums", tone, className)}>
      {rank}
    </span>
  );
}
