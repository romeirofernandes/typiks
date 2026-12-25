import { forwardRef, useCallback, useEffect, useRef, useState } from "react";
import { Tape } from "@/race/tape";
import { ThumbBoard } from "@/race/ThumbBoard";
import { Typist } from "@/race/typist";
import { useRaceKeys } from "@/race/useRaceKeys";
import { missSound, streakNote } from "@/sound/race";
import { newSeed, textFor, wpmOf } from "@shared/race.js";

const SECONDS = 300; // of words: more than anyone warms up for, and new ones come after that
const PAUSE_MS = 2000; // stop for longer than this and your speed starts over
const LOOK_BACK_MS = 10_000;
const ENOUGH = 8; // letters before there is a speed worth showing
const READOUT_MS = 250;

/** How fast you are typing now, not since you came in. */
class Pace {
  keys = [];

  add(at) {
    if (at - this.keys.at(-1) > PAUSE_MS) this.keys = [];
    this.keys.push(at);
    while (at - this.keys[0] > LOOK_BACK_MS) this.keys.shift();
  }

  get wpm() {
    return this.keys.length > ENOUGH ? wpmOf(this.keys.length - 1, this.keys.at(-1) - this.keys[0]) : null;
  }
}

/**
 * Words to type while there is no race: same line, same keys, same sounds, nothing at stake.
 * On a phone they wait for `open`, which brings our keyboard with it. The ref is somewhere for the focus to be.
 */
export const WarmUp = forwardRef(function WarmUp({ thumbs, open, onOpen }, focus) {
  const [text, setText] = useState(() => textFor(newSeed(), SECONDS));
  const [layoutProblem, setLayoutProblem] = useState(false);
  const [typing, setTyping] = useState(false); // there is a speed to show
  const host = useRef(null);
  const speed = useRef(null);
  const run = useRef(null); // what the keys write to, without a render
  const ready = !thumbs || open;

  useEffect(() => {
    const line = host.current;
    const tape = new Tape(line, text, {});
    const current = { typist: new Typist(text), pace: new Pace(), readAt: 0 };
    let frame = 0;
    let last = 0;
    let wrongTimer = 0;
    let laidOut = false;

    const tick = (now) => {
      tape.frame(Math.min(0.05, (now - last) / 1000));
      last = now;
      // stands still when you do
      frame = Math.abs(tape.count - tape.mine) > 0.01 ? requestAnimationFrame(tick) : 0;
    };
    const resize = () => {
      if (!line.clientWidth) return;
      const { fontSize, paddingLeft } = getComputedStyle(line);
      tape.resize(line.clientWidth, line.clientHeight, { size: parseFloat(fontSize), rest: parseFloat(paddingLeft) });
      laidOut = true;
    };
    const observer = new ResizeObserver(resize);

    current.right = (at) => {
      if (laidOut) tape.setMine(current.typist.count);
      if (laidOut && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
      clearTimeout(wrongTimer);
      line.removeAttribute("data-wrong");
      current.pace.add(at);
      if (current.pace.wpm === null || at - current.readAt < READOUT_MS) return;
      current.readAt = at;
      speed.current.textContent = String(Math.round(current.pace.wpm));
      setTyping(true);
    };
    current.wrong = () => {
      line.setAttribute("data-wrong", "");
      clearTimeout(wrongTimer);
      wrongTimer = setTimeout(() => line.removeAttribute("data-wrong"), 220);
      missSound();
    };
    run.current = current;

    let gone = false;
    // measuring letters before their font is here would put every one of them in the wrong place
    document.fonts.load('450 32px "Rubik Variable"').catch(() => {}).then(() => {
      if (gone) return;
      resize();
      tape.setMine(current.typist.count);
      observer.observe(line);
      line.dataset.ready = "";
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      clearTimeout(wrongTimer);
      observer.disconnect();
      tape.destroy();
      line.removeAttribute("data-wrong");
      delete line.dataset.ready;
    };
  }, [text]);

  const press = useCallback((char, at) => {
    const { typist, right, wrong } = run.current;
    // from here on space is a letter, not a press on whatever you clicked last
    if (document.activeElement !== focus.current) focus.current?.focus({ preventScroll: true });
    const result = typist.press(char, at);
    if (result === "wrong") wrong();
    else if (result) right(at);
    else setText(textFor(newSeed(), SECONDS));
    if (result === "word") streakNote(typist.streak);
    return result !== "wrong";
  }, [focus]);
  useRaceKeys({ press, onProblem: () => setLayoutProblem(true), enabled: !thumbs, shared: true });

  let hint = ready ? "Type to warm up" : null;
  if (layoutProblem) hint = "Switch your keyboard to English to type these letters";
  return (
    <>
      <p className="play-speed">
        <span hidden={!typing || layoutProblem}><b ref={speed}>0</b> wpm</span>
        {typing && !layoutProblem ? null : hint}
      </p>
      <div ref={focus} tabIndex={-1} role="group" aria-label="Words to warm up with" className="play-words" data-asleep={!ready || undefined} onClick={onOpen}>
        <p className="sr-only">{text.split(" ").slice(0, 40).join(" ")}</p>
        <div ref={host} className="play-line" aria-hidden="true" />
      </div>
      {thumbs && open ? <ThumbBoard onPress={press} /> : null}
    </>
  );
});
