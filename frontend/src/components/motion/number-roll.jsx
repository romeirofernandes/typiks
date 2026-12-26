import { useState } from "react";
import "./number-roll.css";

/** One place in the number: what was there rolls out below while what is there now comes in from above. */
function Place({ char }) {
  const [{ now, before }, setShown] = useState({ now: char, before: null });
  if (char !== now) setShown({ now: char, before: now });
  return (
    <span className="roll-place">
      <span key={now} className="roll-now" data-rolls={before !== null || undefined}>{now}</span>
      {before !== null ? <span key={`${before}-${now}`} className="roll-before">{before}</span> : null}
    </span>
  );
}

/** A number that moves the way the big one on the front page does: what changed rolls down, the rest stays. */
export function NumberRoll({ text }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="roll">
        {/* counted from the right, so the ones stay the ones when the number gets longer */}
        {[...text].map((char, i) => <Place key={text.length - i} char={char} />)}
      </span>
    </>
  );
}
