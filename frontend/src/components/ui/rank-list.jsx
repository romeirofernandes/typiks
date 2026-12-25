import { RankChip } from "@/components/ui/rank-chip";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";

/** People in order. `rows` are [{ name, value, note }], best first; `me` is the name to light up. */
export function RankList({ rows, unit, me, className }) {
  return (
    <ol className={cn("rounded-3xl bg-card/95 p-2", className)}>
      {rows.map(({ name, value, note }, i) => (
        <li key={name} aria-current={name === me || undefined} className="flex h-13 items-center gap-3 rounded-2xl px-3 aria-[current]:bg-primary/15">
          <RankChip rank={i + 1} className="w-8" />
          <UserAvatar username={name} size="sm" />
          <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
          {note ? <span className="hidden text-sm tabular-nums text-muted-foreground sm:block">{note}</span> : null}
          <span className="w-20 text-right font-medium tabular-nums">{value}<span className="font-normal text-muted-foreground"> {unit}</span></span>
        </li>
      ))}
    </ol>
  );
}
