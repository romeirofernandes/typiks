import { useEffect, useRef, useState } from "react";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useDevice } from "@/hooks/useDevice";
import { usePreferences } from "@/hooks/usePreferences";
import { Sky } from "@/sky/sky";
import { countSound, goSound, lastSecondsSound, loseSound, missSound, passSound, passedSound, streakNote, winSound } from "@/sound/race";
import { LOOKS } from "./looks";
import { isCalm } from "./motion";
import { stageFor } from "./stage";
import { ThumbBoard } from "./ThumbBoard";
import { useRaceKeys } from "./useRaceKeys";
import "./race.css";

const READOUT_MS = 250; // often enough to feel live, slow enough to read
const PASS_BY = 2; // letters. Less than that is a tie, not a pass.
const LEAD_REACH = 16; // letters of lead that push the light most of the way

const leadText = (lead) => (lead === 0 ? "Level" : `${Math.abs(lead)} ${lead > 0 ? "ahead" : "behind"}`);

/**
 * Runs one race. React draws the frame around it once; from the first key to the last, everything that moves is
 * moved by hand in a single loop, so a key press never waits for a render.
 * `result` is what to show once it is over; `notice` is one line to show while it runs.
 */
export function RaceScreen({ race, me, rival, result, notice, children }) {
  const { raceLook: look, rivalCursor } = usePreferences();
  const hidden = rivalCursor === "hidden"; // then the text is drawn as if you race alone
  const [phase, setPhase] = useState(race.phase);
  const [away, setAway] = useState(false);
  const [layoutProblem, setLayoutProblem] = useState(false);
  const thumbs = useDevice() === "thumbs";
  const parts = useRef({}); // the nodes the loop writes to
  const part = (name) => (node) => { parts.current[name] = node; };
  const live = phase === "countdown" || phase === "racing";

  useEffect(() => setPhase(race.phase), [race]);

  useEffect(() => {
    const { root, stage: host, sky: canvas, flag, clock, count, myWpm, rivalWpm, lead: leadNode } = parts.current;
    const pushing = LOOKS[look].sky === "push" && Boolean(race.rival); // nobody to push against when you race alone
    const stage = stageFor(look, host, race.text, flag);
    const lights = canvas.appendChild(document.createElement("canvas"));
    const sky = Sky.on(lights, pushing ? "push" : "belt");
    let frame = 0;
    let last = performance.now();
    let readAt = 0;
    let theirs = -1;
    let second = null;
    let front = 0; // who was in front: 1 me, -1 them
    let split = 0.5;
    let power = 0;
    let lastKey = -Infinity;
    let wrongTimer = 0;

    const resize = () => {
      const { width, height, top, bottom } = host.getBoundingClientRect();
      if (!width || !height) return;
      stage.resize(width, height);
      const page = root.getBoundingClientRect();
      sky?.resize(page.width, page.height, pushing
        ? { x: 0, y: (top + bottom) / 2 - page.top, s: bottom < page.bottom - 1 ? bottom - page.top : page.height * 2 }
        : { x: page.width * 0.5, y: page.height * 1.12, s: 1 }); // off the bottom of the page
    };
    const observer = new ResizeObserver(resize);

    const say = (node, text) => { if (node && node.textContent !== text) node.textContent = text; };

    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      race.tick(now);
      const elapsed = race.elapsed(now);

      if (race.rival && race.rival.count !== theirs) {
        theirs = race.rival.count;
        stage.setTheirs(theirs);
      }
      stage.frame(dt);

      const lead = race.rival ? race.me.count - race.rival.count : 0;
      if (race.phase === "racing" && race.rival && Math.abs(lead) >= PASS_BY && Math.sign(lead) !== front) {
        // the first letters are not a pass
        if (front) (lead > 0 ? passSound : passedSound)();
        front = Math.sign(lead);
        root.dataset.front = front > 0 ? "me" : "rival";
      }

      power += ((now - lastKey < 900 ? 1 : 0) - power) * (1 - Math.exp(-5 * dt));
      if (pushing && sky) {
        split += (0.5 + 0.44 * Math.tanh(lead / LEAD_REACH) - split) * (isCalm() ? 1 : 1 - Math.exp(-4 * dt));
        sky.setSplit(split);
        sky.stale ||= isCalm();
      }
      sky?.draw(dt, power * 0.35, isCalm());

      const left = race.phase === "ready" || race.phase === "countdown" ? race.durationMs / 1000 : Math.ceil((race.durationMs - elapsed) / 1000);
      const toGo = race.phase === "countdown" ? Math.ceil(-elapsed / 1000) : 0;
      const beat = `${race.phase}${toGo || left}`;
      if (beat !== second) {
        second = beat;
        say(clock, String(left));
        if (!toGo) say(count, "");
        root.toggleAttribute("data-last", race.phase === "racing" && left <= 3);
        if (race.phase === "racing" && left <= 3 && left > 0) lastSecondsSound();
        if (toGo > 0) {
          say(count, String(toGo));
          countSound();
          if (!isCalm()) count.animate([{ opacity: 0, transform: "scale(1.25)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
        }
      }
      if (now - readAt > READOUT_MS) {
        readAt = now;
        const before = race.phase === "ready" || race.phase === "countdown" || (race.phase === "racing" && elapsed <= 1500);
        const speedOf = (who) => (before ? "0" : String(Math.round(who.wpm(elapsed))));
        say(myWpm, speedOf(race.me));
        if (race.rival) say(rivalWpm, speedOf(race.rival));
        if (race.rival && race.phase === "racing") say(leadNode, leadText(lead));
      }
    };

    const stop = [
      race.on("phase", (next) => {
        setPhase(next);
        if (next === "racing") goSound();
        if (next === "finished") {
          stage.setTheirs(race.rival?.count ?? 0);
          (race.outcome < 0 ? loseSound : winSound)();
        }
      }),
      race.on("key", ({ result, streak }) => {
        lastKey = performance.now();
        stage.setMine(race.me.count);
        clearTimeout(wrongTimer);
        root.removeAttribute("data-wrong");
        if (result === "word") streakNote(streak);
      }),
      race.on("wrong", () => {
        root.setAttribute("data-wrong", "");
        clearTimeout(wrongTimer);
        wrongTimer = setTimeout(() => root.removeAttribute("data-wrong"), 220);
        missSound();
      }),
    ];

    let gone = false;
    // measuring letters before their font is here would put every one of them in the wrong place
    document.fonts.load('450 32px "Rubik Variable"').catch(() => {}).then(() => {
      if (gone) return;
      resize();
      stage.setMine(race.me.count);
      observer.observe(host);
      host.dataset.ready = "";
      last = performance.now();
      frame = requestAnimationFrame(tick);
    });

    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      clearTimeout(wrongTimer);
      observer.disconnect();
      stop.forEach((off) => off());
      stage.destroy();
      sky?.destroy();
      lights.remove();
      delete host.dataset.ready;
      ["data-front", "data-wrong", "data-last"].forEach((name) => root.removeAttribute(name));
    };
  }, [race, look, hidden]);

  useRaceKeys({ press: (char, at) => race.press(char, at), onProblem: () => setLayoutProblem(true), enabled: live && !thumbs });

  // the race goes on without you, so say how to get back in
  useEffect(() => {
    if (!live) return undefined;
    const update = () => setAway(!document.hasFocus());
    window.addEventListener("blur", update);
    window.addEventListener("focus", update);
    return () => {
      window.removeEventListener("blur", update);
      window.removeEventListener("focus", update);
      setAway(false);
    };
  }, [live]);

  let note = notice;
  if (phase === "ended" && !note) note = "Counting the last letters";
  if (live && layoutProblem) note = "Switch your keyboard to English to type these letters";
  if (live && away && !thumbs) note = "Click here to keep typing";

  return (
    <div className="race" ref={part("root")} data-phase={phase} data-look={look} data-rival-cursor={rivalCursor} data-thumbs={thumbs || undefined}>
      <div className="race-sky" ref={part("sky")} aria-hidden="true" />

      <header className="race-top">
        <Player who="me" name={me.name} wpm={part("myWpm")} />
        <div className="race-clock">
          <strong ref={part("clock")} role="timer">{race.durationMs / 1000}</strong>
          {race.rival ? <span ref={part("lead")}>Level</span> : null}
        </div>
        {race.rival ? <Player who="rival" name={rival.name} note={rival.note} wpm={part("rivalWpm")} /> : <span />}
      </header>

      <div className="race-stage" ref={part("stage")}>
        <p className="sr-only">{race.text.split(" ").slice(0, 40).join(" ")}</p>
        {race.rival && !hidden ? (
          <div className="race-flag" ref={part("flag")} aria-hidden="true">
            <UserAvatar key={rival.name} username={rival.name} size="sm" />
          </div>
        ) : null}
      </div>

      <div className="race-count" aria-live="assertive"><span ref={part("count")} /></div>
      {note ? <p className="race-note" role="status" data-late={phase === "ended" || undefined}>{note}</p> : null}
      {live && thumbs ? <ThumbBoard onPress={(char, at) => { const result = race.press(char, at); return result !== "wrong"; }} /> : null}
      {phase === "finished" ? result : null}
      {children}
    </div>
  );
}

function Player({ who, name, note, wpm }) {
  return (
    <div className="race-player" data-who={who}>
      <UserAvatar key={name} username={name} />
      <div>
        <span className="race-name">{name}</span>
        <span className="race-speed"><b ref={wpm}>0</b> wpm{note ? <em>{note}</em> : null}</span>
      </div>
    </div>
  );
}
