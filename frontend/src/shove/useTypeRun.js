import { useCallback, useEffect, useRef, useState } from "react";

const FRESH = { index: 0, wrong: false, status: "idle", wpm: 0, won: false, seconds: 0, margin: 0, left: 0 };

/**
 * The playable hero. Type `text` from the first keystroke, no click needed,
 * spaces included. A pace ghost starts on the same keystroke at `ghostWpm`.
 * The race is over the moment either of you finishes; `left` says how much you still had to go.
 * Desktop listens on window, touch screens type into the input `inputProps` is spread on.
 */
export function useTypeRun({ text, ghostWpm, enabled = true }) {
  const [run, setRun] = useState(FRESH);
  const runRef = useRef(FRESH);
  const startRef = useRef(0);

  const commit = useCallback((next) => {
    runRef.current = next;
    setRun(next);
  }, []);

  const reset = useCallback(() => {
    startRef.current = 0;
    commit(FRESH);
  }, [commit]);

  // How many characters the ghost has typed by now, past the end if it already won. Read it per frame.
  const ghostChars = useCallback(
    (now = performance.now()) =>
      startRef.current ? ((now - startRef.current) / 60000) * ghostWpm * 5 : 0,
    [ghostWpm]
  );

  const press = useCallback(
    (raw) => {
      const run = runRef.current;
      if (run.status === "done") return false;
      const key = raw.toLowerCase();
      const now = performance.now();
      if (key !== text[run.index]) {
        if (run.status === "running") commit({ ...run, wrong: true });
        return false;
      }
      if (!startRef.current) startRef.current = now;

      const index = run.index + 1;
      const elapsed = now - startRef.current;
      const wpm = index > 4 && elapsed > 0 ? Math.round(index / 5 / (elapsed / 60000)) : 0;
      const ghostMs = (text.length / (ghostWpm * 5)) * 60000;
      const done = index >= text.length;
      commit({
        index,
        wrong: false,
        status: done ? "done" : "running",
        wpm,
        won: done && elapsed <= ghostMs,
        seconds: elapsed / 1000,
        margin: Math.abs(ghostMs - elapsed) / 1000,
        left: 0,
      });
      return true;
    },
    [text, ghostWpm, commit]
  );

  useEffect(() => {
    if (!enabled) return undefined;
    const onKeyDown = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select")) return;
      if (event.key === " ") {
        // before a race space belongs to the page; during one it must never press a focused button
        if (runRef.current.status !== "running") return;
        event.preventDefault();
        press(" ");
      } else if (/^[a-z]$/i.test(event.key)) press(event.key);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, press]);

  useEffect(() => {
    if (run.status !== "running") return undefined;
    const ghostMs = (text.length / (ghostWpm * 5)) * 60000;
    const timer = setTimeout(() => {
      const { index } = runRef.current;
      commit({
        ...runRef.current,
        wrong: false,
        status: "done",
        won: false,
        wpm: Math.round(index / 5 / (ghostMs / 60000)),
        seconds: ghostMs / 1000,
        margin: 0,
        left: text.slice(index).replace(/ /g, "").length,
      });
    }, startRef.current + ghostMs - performance.now());
    return () => clearTimeout(timer);
  }, [run.status, text, ghostWpm, commit]);

  // Leaving for the auth view, coming back, or turning the phone starts clean.
  const race = enabled ? text : null;
  const [lastRace, setLastRace] = useState(race);
  if (lastRace !== race) {
    setLastRace(race);
    setRun(FRESH);
  }
  useEffect(() => {
    runRef.current = FRESH;
    startRef.current = 0;
  }, [race]);

  const inputProps = {
    "aria-label": `Type this to race: ${text}`,
    autoCapitalize: "none",
    autoComplete: "off",
    autoCorrect: "off",
    spellCheck: false,
    value: "",
    onChange: (event) => {
      for (const char of event.target.value) press(char);
    },
  };

  return { run, reset, press, ghostChars, inputProps };
}
