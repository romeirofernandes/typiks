import { Suspense, lazy, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useAuth } from "@/hooks/useAuth";
import { historyQuery } from "@/lib/queries";
import { pages } from "@/pages/pages";

const HistoryChart = lazy(pages.chart);
const VIEWS = [{ value: "speeds", label: "Speed" }, { value: "ratings", label: "Rating" }];
const EMPTY = { speeds: "Two races and your speed gets a line here.", ratings: "Two races against people and your rating gets a line here." };

const UNITS = { speeds: " wpm", ratings: "" };

function rangeOf(points, unit) {
  const values = points.map(({ value }) => Math.round(value));
  return `Between ${Math.min(...values)} and ${Math.max(...values)}${unit}`;
}

/** How your speed and rating have moved over your last hundred races. */
export function History({ device }) {
  const { state: { currentUser } } = useAuth();
  const [view, setView] = useState("speeds");
  const { data, isError } = useQuery(historyQuery(currentUser, device));
  const points = data?.[view] ?? [];
  let note = null;
  if (isError && !data) note = "We could not load your races.";
  else if (data && points.length < 2) note = EMPTY[view];

  return (
    <section className="mb-8 rounded-3xl bg-card/95 p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-medium">{points.length > 1 ? `Your last ${points.length} races` : "Your races"}</h2>
          <p className="min-h-6 text-foreground/75 tabular-nums">{points.length > 1 ? rangeOf(points, UNITS[view]) : null}</p>
        </div>
        <SegmentedControl aria-label="Show" value={view} onChange={setView} options={VIEWS} className="w-48" />
      </header>
      <div className="mt-4 h-52">
        {note ? <p className="grid h-full place-items-center text-center text-pretty text-foreground/75">{note}</p> : null}
        {points.length > 1 ? <Suspense fallback={null}><HistoryChart key={view} points={points} unit={UNITS[view]} /></Suspense> : null}
      </div>
    </section>
  );
}
