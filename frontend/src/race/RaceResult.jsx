import { Suspense, lazy, useEffect, useState } from "react";
import { NumberTicker } from "@/components/motion/number-ticker";
import { Key } from "@/components/ui/key";
import { ACCENTS } from "@/lib/accents";
import { getPreferences } from "@/lib/player-preferences";
import { isCalm } from "./motion";

const Confetti = lazy(() => import("react-confetti"));
const colors = () => [ACCENTS[getPreferences().accent].color, "#f4f3ee"];

/** Fingers are still going when the clock runs out; their last keys must not press a button. */
const SETTLE_MS = 700;

function headline(race, name, left) {
  const { outcome } = race;
  if (outcome === null) return "Time";
  if (outcome === 0) return "Dead even";
  if (left && outcome > 0) return `${name} left, so you win`;
  const gap = Math.abs(race.me.count - race.rival.count);
  if (gap === 0) return outcome > 0 ? "You got there first" : `${name} got there first`;
  const by = `${gap} ${gap === 1 ? "letter" : "letters"}`;
  return outcome > 0 ? `You won by ${by}` : `${name} won by ${by}`;
}

/**
 * How it went, and what next. Other choices go in as children.
 * `board` is for races with more than two people, who need more than a headline.
 * `line` is one sentence under the numbers, about the rating for example.
 */
export function RaceResult({ race, rival, title, board, line, next, onLeave, children }) {
  const { me, outcome } = race;
  const [settling, setSettling] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setSettling(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <section className="race-result" data-settling={settling || undefined} aria-live="polite">
      {outcome > 0 && !isCalm() ? (
        <Suspense fallback={null}>
          <Confetti className="race-confetti" width={window.innerWidth} height={window.innerHeight} recycle={false} numberOfPieces={220} gravity={0.22} colors={colors()} />
        </Suspense>
      ) : null}
      <h1>{title ?? headline(race, rival?.name, rival?.left)}</h1>
      <p className="race-score">
        <NumberTicker value={Math.round(me.wpm(race.durationMs))} startOnView={false} duration={0.7} />
        <span>wpm</span>
      </p>
      <dl>
        <div><dt>Accuracy</dt><dd>{Math.round(me.accuracy)}%</dd></div>
        <div><dt>Clean words in a row</dt><dd>{me.bestStreak}</dd></div>
        {race.rival && !board ? <div><dt>{rival.name}</dt><dd>{Math.round(race.rival.wpm(race.durationMs))} wpm</dd></div> : null}
      </dl>
      {board}
      <p className="race-line">{line}</p>
      <div className="race-actions">
        <button type="button" className="race-btn" onClick={next.onClick}>{next.label} <Key k="Enter" /></button>
        {children}
      </div>
      <button type="button" className="race-quiet" onClick={onLeave}>Done <Key k="Escape" /></button>
    </section>
  );
}
