import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FIXTURE_MODES, getFixtureMode, setFixtureMode } from "@/lib/dev/data-fixtures";

const LABELS = { demo: "Demo data", worst: "Worst case", empty: "Empty", one: "One" };

// Dev-only chrome: swaps API data for worst-case fixtures (see lib/dev/data-fixtures.js).
// Deliberately plain so it never reads as part of the design under test.
export default function DataFixtureToggle() {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState(getFixtureMode);

  const select = (next) => {
    setFixtureMode(next);
    setMode(next);
    queryClient.invalidateQueries();
  };

  return (
    <div
      role="radiogroup"
      aria-label="Fixture data"
      className="fixed bottom-2 left-1/2 z-[200] flex -translate-x-1/2 gap-0.5 rounded-full bg-neutral-300/90 p-0.5 font-[system-ui] text-[11px] text-neutral-700 shadow"
    >
      {FIXTURE_MODES.map((key) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={mode === key}
          onClick={() => select(key)}
          className={`whitespace-nowrap rounded-full px-2.5 py-1 ${mode === key ? "bg-white text-neutral-900 shadow-sm" : ""}`}
        >
          {LABELS[key]}
        </button>
      ))}
    </div>
  );
}
