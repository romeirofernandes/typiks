import { RankChip } from "@/components/ui/rank-chip";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";

/** People in order, best first. Your own row stays in sight when the list scrolls. `rows` are [{ name, value, note }], or with `columns` a `cells` list for the wide screen. */
export function RankList({ rows, unit, me, from = 1, columns, className }) {
  const grid = columns ? { "--cells": `repeat(${columns.length}, minmax(5rem, 1fr))` } : undefined;
  const line = cn("grid items-center gap-x-4 px-3", columns ? "grid-cols-[2.5rem_minmax(0,1fr)_5rem] lg:grid-cols-[2.5rem_minmax(8rem,1.6fr)_var(--cells)_4rem]" : "grid-cols-[2.5rem_minmax(0,1fr)_auto]");
  return (
    <div className={className} style={grid}>
      {columns ? (
        <div aria-hidden="true" className={cn(line, "sticky top-0 z-2 hidden h-10 bg-card text-sm text-muted-foreground lg:grid")}>
          <span /><span>Player</span>{columns.map((name) => <span key={name} className="text-right">{name}</span>)}<span className="text-right">Rating</span>
        </div>
      ) : null}
      <ol>
        {rows.map(({ name, value, note, cells }, i) => (
          <li key={name} aria-current={name === me || undefined} className={cn(line, "min-h-14 rounded-xl aria-[current]:bg-[color-mix(in_oklab,var(--primary)_18%,var(--card))] lg:aria-[current]:sticky lg:aria-[current]:bottom-0 lg:aria-[current]:z-1", columns ? "lg:aria-[current]:top-10" : "lg:aria-[current]:top-0")}>
            <RankChip rank={from + i} className="w-10" />
            <span className="flex min-w-0 items-center gap-3">
              <UserAvatar username={name} />
              <span className="min-w-0 leading-tight">
                <span className="block truncate font-medium">{name}</span>
                {note ? <span className={cn("block truncate text-sm tabular-nums text-muted-foreground", columns && "lg:hidden")}>{note}</span> : null}
              </span>
            </span>
            {columns ? cells.map((cell, at) => <span key={columns[at]} className="hidden truncate text-right tabular-nums text-foreground/75 lg:block">{cell}</span>) : null}
            <span className="text-right text-lg font-medium tabular-nums">{value}{unit ? <span className="text-sm font-normal text-muted-foreground"> {unit}</span> : null}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
