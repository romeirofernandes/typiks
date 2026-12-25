import { useRef } from "react";
import { codeOf, keyDown, keyUp } from "@/sound/keys";
import "./thumb-board.css";

// Twenty columns. The outer keys of the short rows own the empty space beside them, so there is nowhere to miss.
const ROWS = [
  [..."qwertyuiop"].map((key) => ({ key, span: 2 })),
  [..."asdfghjkl"].map((key) => ({ key, span: "al".includes(key) ? 3 : 2, side: { a: "end", l: "start" }[key] })),
  [..."zxcvbnm"].map((key) => ({ key, span: "zm".includes(key) ? 5 : 2, side: { z: "end", m: "start" }[key] })),
  [{ key: " ", span: 20 }],
];
const flash = (element, right) => {
  element.dataset.down = right ? "right" : "wrong";
  clearTimeout(element.timer);
  element.timer = setTimeout(() => delete element.dataset.down, 130);
};

/**
 * Our own keyboard for thumbs. The system one hides half the page, corrects you, and swipes whole words;
 * this one answers on touch-down and takes both thumbs at once. `onPress(key, time)` returns whether it was right.
 */
export function ThumbBoard({ onPress }) {
  const held = useRef(0);
  const press = (element, time) => {
    keyDown(codeOf(element.dataset.key));
    const right = onPress(element.dataset.key, time);
    flash(element, right);
    navigator.vibrate?.(right ? 8 : 35);
  };
  return (
    <div
      className="thumb-board"
      role="group"
      aria-label="Keyboard"
      onPointerDown={(event) => {
        const key = event.target.closest("[data-key]");
        if (!key || !event.isTrusted) return; // made by a script, not by a finger
        held.current = event.timeStamp;
        press(key, event.timeStamp);
      }}
      onPointerUp={(event) => {
        const key = event.target.closest("[data-key]");
        if (key) keyUp(codeOf(key.dataset.key));
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {ROWS.flat().map(({ key, span, side }) => (
        <button
          key={key}
          type="button"
          data-key={key}
          aria-label={key === " " ? "Space" : undefined}
          style={{ gridColumn: `span ${span}`, justifyContent: side }}
          // a real touch already counted on the way down; this is for screen readers
          onClick={(event) => { if (event.isTrusted && event.timeStamp - held.current > 1000) press(event.currentTarget, event.timeStamp); }}
        >
          <span>{key}</span>
        </button>
      ))}
    </div>
  );
}
