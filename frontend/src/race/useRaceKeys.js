import { useEffect, useRef } from "react";
import { keyDown, keyUp, loadKeySounds } from "@/sound/keys";

const typing = (target) => target instanceof HTMLElement && target.closest("input, textarea, [contenteditable='true']");

/**
 * The real keyboard, heard straight from the window: no hidden input that can lose focus, no autocorrect.
 * `press(char, time)` gets the moment the key went down, not the moment we got round to it.
 * `onProblem` hears about "layout" (an input method is swallowing the letters).
 * `shared` is for a page with more on it than the race: space and enter still press a focused button there.
 */
export function useRaceKeys({ press, onProblem, enabled, shared = false }) {
  const latest = useRef();
  latest.current = { press, onProblem };

  useEffect(() => {
    if (!enabled) return undefined;
    loadKeySounds();
    const onDown = (event) => {
      if (!event.isTrusted) return; // made by a script, not by a key
      if (event.metaKey || event.ctrlKey || event.altKey || typing(event.target)) return;
      const pressable = { " ": "button", Enter: "a, button" }[event.key];
      if (shared && event.target.closest?.(`[role='dialog']${pressable ? `, ${pressable}` : ""}`)) return;
      if (event.key === "Process" || event.isComposing || event.key === "Dead") {
        latest.current.onProblem?.("layout");
        return;
      }
      if (shared && /^\d$/.test(event.key)) return; // numbers open pages, and a prevented key is not a shortcut
      const letter = event.key.length === 1;
      // space scrolls and presses buttons, quote and slash open search in Firefox
      if (letter || event.key === "Backspace") event.preventDefault();
      if (event.repeat) return;
      keyDown(event.code);
      if (letter) latest.current.press(event.key, event.timeStamp);
    };
    const onUp = (event) => keyUp(event.code);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, [enabled, shared]);
}
