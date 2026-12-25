import { useCallback, useEffect, useRef, useState } from "react";
import { LocalRace } from "@/race/local-race";
import { Tape } from "@/race/tape";
import { useRaceKeys } from "@/race/useRaceKeys";
import { missSound, streakNote, winSound } from "@/sound/race";
import { RANKED_SECONDS, newSeed, textFor } from "@shared/race.js";

const newRace = () => new LocalRace({ text: textFor(newSeed(), RANKED_SECONDS), seconds: RANKED_SECONDS });

/**
 * The 15 seconds of a race, alone, on a page with more on it. No countdown: your first letter starts it.
 * `root` gets the page and `stage` the line of words. `onKey` hears every right letter, and `onFrame` runs every
 * frame, with { race, elapsed, left, now, dt }. `size` turns the width of the page into the size of the words.
 */
export function useTry({ enabled, thumbs, size, onFrame, onKey }) {
  const [race, setRace] = useState(newRace);
  const [phase, setPhase] = useState("ready");
  const root = useRef(null);
  const stage = useRef(null);
  const wrong = useRef(null);
  const latest = useRef();
  latest.current = { onFrame, onKey };

  useEffect(() => {
    const page = root.current;
    const line = stage.current;
    const tape = new Tape(line, race.text, {});
    let frame = 0;
    let last = 0;
    let wrongTimer = 0;

    const resize = () => {
      if (!line.clientWidth) return;
      tape.resize(line.clientWidth, line.clientHeight, { size: size(page.clientWidth), rest: parseFloat(getComputedStyle(line).paddingLeft) });
    };
    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const waiting = race.phase === "ready";
      if (!waiting) race.tick(now);
      if (tape.layout) tape.frame(dt); // a phone on its side has no room for the words
      const elapsed = waiting ? 0 : race.elapsed(now);
      latest.current.onFrame({ race, elapsed, left: Math.max(0, Math.ceil((race.durationMs - elapsed) / 1000)), now, dt });
    };
    wrong.current = () => {
      page.setAttribute("data-wrong", "");
      clearTimeout(wrongTimer);
      wrongTimer = setTimeout(() => page.removeAttribute("data-wrong"), 220);
      missSound();
    };
    const stop = [
      race.on("phase", (next) => {
        setPhase(next);
        if (next === "finished") winSound();
      }),
      race.on("wrong", () => wrong.current()),
      race.on("key", ({ result, streak }) => {
        tape.setMine(race.me.count);
        page.removeAttribute("data-wrong");
        if (result === "word") streakNote(streak);
        latest.current.onKey();
      }),
    ];
    const observer = new ResizeObserver(resize);
    let gone = false;
    // measuring letters before their font is here would put every one of them in the wrong place
    document.fonts.load('450 32px "Rubik Variable"').catch(() => {}).then(() => {
      if (gone) return;
      resize();
      tape.setMine(race.me.count);
      observer.observe(line);
      line.dataset.ready = "";
      last = performance.now();
      frame = requestAnimationFrame(tick);
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      clearTimeout(wrongTimer);
      observer.disconnect();
      stop.forEach((off) => off());
      tape.destroy();
      page.removeAttribute("data-wrong");
    };
  }, [race, size]);

  const press = useCallback((char, at) => {
    if (race.phase === "ready") {
      if (char.toLowerCase() !== race.text[0]) {
        wrong.current();
        return false;
      }
      race.startAt = at;
      race.enter("racing");
    }
    return race.press(char, at) !== "wrong";
  }, [race]);
  useRaceKeys({ press, enabled: enabled && !thumbs && phase !== "finished", shared: true });

  const again = useCallback(() => {
    setRace(newRace());
    setPhase("ready");
  }, []);
  // left in the middle of it: it starts over
  useEffect(() => { if (!enabled && phase === "racing") again(); }, [enabled, phase, again]);
  return { race, phase, root, stage, press, again };
}
