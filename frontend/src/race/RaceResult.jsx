import { Suspense, lazy, useEffect, useRef } from "react";
import { NumberTicker } from "@/components/motion/number-ticker";
import { isCalm } from "./motion";

const Confetti = lazy(() => import("react-confetti"));
const COLORS = ["#a98bff", "#d8c8ff", "#6f4fe0", "#f4f3ee"];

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
 * How it went, and what next. Enter does `next`, Escape does `onLeave`; other choices go in as children.
 * `board` is for races with more than two people, who need more than a headline.
 * `line` is one sentence under the numbers, about the rating for example.
 */
export function RaceResult({ race, rival, title, board, line, next, onLeave, children }) {
  const { me, outcome } = race;
  const latest = useRef();
  latest.current = { next, onLeave };

  useEffect(() => {
    let ready = false;
    const timer = setTimeout(() => { ready = true; }, SETTLE_MS);
    const onKey = (event) => {
      if (!ready || event.repeat) return;
      if (event.key === "Escape") latest.current.onLeave();
      if (event.key !== "Enter" || event.target.closest?.("a, button")) return;
      event.preventDefault();
      latest.current.next.onClick();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <section className="race-result" aria-live="polite">
      {outcome > 0 && !isCalm() ? (
        <Suspense fallback={null}>
          <Confetti className="race-confetti" width={window.innerWidth} height={window.innerHeight} recycle={false} numberOfPieces={220} gravity={0.22} colors={COLORS} />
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
        <button type="button" className="race-btn" onClick={next.onClick}>{next.label} <kbd>Enter</kbd></button>
        {children}
      </div>
      <button type="button" className="race-quiet" onClick={onLeave}>Done</button>
    </section>
  );
}
