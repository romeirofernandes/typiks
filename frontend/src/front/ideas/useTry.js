import { useCallback, useEffect, useRef, useState } from "react";
import { useDevice } from "@/hooks/useDevice";
import { LocalRace } from "@/race/local-race";
import { isCalm } from "@/race/motion";
import { Tape } from "@/race/tape";
import { pacerKeys } from "@/race/typist";
import { useRaceKeys } from "@/race/useRaceKeys";
import { Sky } from "@/sky/sky";
import { missSound, streakNote, winSound } from "@/sound/race";
import { RANKED_SECONDS, newSeed, textFor } from "@shared/race.js";

const THEIR_WPM = { keys: 45, thumbs: 32 };

function newRace(device, alone) {
  const text = textFor(newSeed(), RANKED_SECONDS);
  return new LocalRace({ text, seconds: RANKED_SECONDS, rivalKeys: alone ? null : pacerKeys(text, THEIR_WPM[device], RANKED_SECONDS * 1000) });
}

/**
 * A real race against the computer, right on the landing. There is no countdown: your first letter starts it.
 * `alone` leaves the computer out. `onKey` hears where on the page the letter was.
 * `parts` are the nodes it draws in: { root, stage, flag?, sky? }. `onFrame({ race, lead, left, now })` is for the rest.
 */
export function useTry({ look = "push", onFrame, onKey, size, alone = false }) {
  const device = useDevice();
  const [race, setRace] = useState(() => newRace(device, alone));
  const [phase, setPhase] = useState("ready");
  const parts = useRef({});
  const part = (name) => (node) => { parts.current[name] = node; };
  const latest = useRef();
  latest.current = { onFrame, onKey };

  useEffect(() => {
    const { root, stage, flag, sky: lights } = parts.current;
    const tape = new Tape(stage, race.text, { flag });
    const canvas = lights?.appendChild(document.createElement("canvas"));
    const sky = canvas && Sky.on(canvas, look);
    let frame = 0;
    let last = performance.now();
    let split = 0.5;
    let power = 0;
    let lastKey = -Infinity;
    let wrongTimer = 0;
    let from = { left: 0, top: 0 };

    const resize = () => {
      const { width, height, top, bottom } = stage.getBoundingClientRect();
      const page = root.getBoundingClientRect();
      from = { left: stage.getBoundingClientRect().left - page.left, top: top - page.top };
      const pad = parseFloat(getComputedStyle(stage).paddingLeft);
      tape.resize(width, height, { size: size?.(page.width), ...(pad ? { rest: pad } : {}) });
      const board = root.querySelector(".thumb-board")?.getBoundingClientRect().top;
      sky?.resize(page.width, page.height, look === "push" ? { x: 0, y: (top + bottom) / 2, s: board ?? page.height * 2 } : { x: page.width * 0.5, y: page.height * 1.12, s: 1 });
    };
    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (race.phase !== "ready") race.tick(now);
      const waiting = race.phase === "ready";
      if (race.rival) tape.setTheirs(race.rival.count);
      tape.frame(dt);
      const lead = race.rival ? race.me.count - race.rival.count : 0;
      power += ((now - lastKey < 900 ? 1 : 0) - power) * (1 - Math.exp(-5 * dt));
      // before you start the two lights lean on each other, now one a little further, now the other
      const to = waiting ? 0.5 + 0.06 * Math.sin(now / 1100) : 0.5 + 0.44 * Math.tanh(lead / 16);
      split += (to - split) * (1 - Math.exp(-4 * dt));
      if (look === "push") sky?.setSplit(isCalm() ? 0.5 : split);
      sky?.draw(dt, power * 0.35, isCalm());
      latest.current.onFrame?.({ race, lead, now, dt, elapsed: waiting ? 0 : race.elapsed(now), left: waiting ? RANKED_SECONDS : Math.max(0, Math.ceil((race.durationMs - race.elapsed(now)) / 1000)) });
    };
    const flash = () => {
      root.setAttribute("data-wrong", "");
      clearTimeout(wrongTimer);
      wrongTimer = setTimeout(() => root.removeAttribute("data-wrong"), 220);
      missSound();
    };
    const stop = [
      race.on("phase", (next) => {
        setPhase(next);
        if (next === "finished" && (alone || race.outcome > 0)) winSound();
      }),
      race.on("wrong", flash),
      race.on("key", ({ char, result, streak }) => {
        lastKey = performance.now();
        tape.setMine(race.me.count);
        root.removeAttribute("data-wrong");
        if (result === "word") streakNote(streak);
        latest.current.onKey?.({ char, x: from.left + tape.caretAt, y: from.top + tape.top });
      }),
    ];
    race.flash = flash;
    const observer = new ResizeObserver(resize);
    let gone = false;
    document.fonts.load('450 32px "Rubik Variable"').catch(() => {}).then(() => {
      if (gone) return;
      resize();
      tape.setMine(race.me.count);
      observer.observe(stage);
      observer.observe(root);
      stage.dataset.ready = "";
      frame = requestAnimationFrame(tick);
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      clearTimeout(wrongTimer);
      observer.disconnect();
      stop.forEach((off) => off());
      tape.destroy();
      sky?.destroy();
      canvas?.remove();
    };
  }, [race, look, size, alone]);

  const press = useCallback((char, at) => {
    if (race.phase === "ready") {
      if (char.toLowerCase() !== race.text[0]) {
        race.flash();
        return false;
      }
      race.startAt = at;
      race.enter("racing");
    }
    return race.press(char, at) !== "wrong";
  }, [race]);
  useRaceKeys({ press, enabled: phase !== "finished", shared: true });
  const again = () => {
    setRace(newRace(device, alone));
    setPhase("ready");
  };
  return { race, phase, part, press, again, thumbs: device === "thumbs" };
}
