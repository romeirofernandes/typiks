import { curveMonotoneX } from "@visx/curve";
import { Grid } from "@/components/charts/grid";
import { Line } from "@/components/charts/line";
import { LineChart } from "@/components/charts/line-chart";
import { ChartTooltip } from "@/components/charts/tooltip";

const day = (at) => new Date(at).toLocaleDateString("en", { month: "short", day: "numeric" });

/** One line through your last races, evenly spaced: ten races in an evening should not become one dot. */
export default function HistoryChart({ points, unit }) {
  const data = points.map(({ at, value }, i) => ({ race: i + 1, at, value: Math.round(value) }));
  return (
    <LineChart data={data} xDataKey="race" xScaleType="linear" aspectRatio="auto" margin={{ top: 12, right: 4, bottom: 12, left: 4 }} className="h-full">
      <Grid horizontal numTicksRows={4} />
      <Line dataKey="value" curve={curveMonotoneX} strokeWidth={2.5} fadeEdges={false} />
      <ChartTooltip
        showDatePill={false}
        content={({ point }) => (
          <div className="px-3 py-2 text-sm tabular-nums">
            <p className="font-medium">{point.value}{unit}</p>
            <p className="text-chart-tooltip-muted">{day(point.at)}</p>
          </div>
        )}
      />
    </LineChart>
  );
}
