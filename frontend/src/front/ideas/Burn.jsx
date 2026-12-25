import { useEffect, useRef, useState } from "react";
import { Image01Icon } from "hugeicons-react";
import { CopyButton } from "@/components/ui/copy-button";
import { Key } from "@/components/ui/key";
import { Poster } from "@/components/ui/poster";
import { UserAvatar } from "@/components/ui/user-avatar";
import { rememberSpeed } from "@/lib/session";
import { racePoster, sharePoster } from "@/lib/share";
import { isCalm } from "@/race/motion";
import { passSound } from "@/sound/race";
import { Frame, RaceSomeone } from "./Frame";
import { NumberSky } from "./number-sky";
import { useTry } from "./useTry";

const FACES = [["juniper", 30], ["otto", 45], ["river", 60], ["nova", 80], ["biscuit", 100]];
const DIGIT = 0.62; // the room for one digit, in letter heights; the same in ideas.css
const TOP_WPM = 115; // the end of the line
const READOUT_MS = 320;
const FLY_MS = 380;
const SETTLE_MS = 900; // after a race the fingers go on for a moment
const wordSize = (width) => Math.min(68, Math.max(32, width * 0.045));

/** Where the number has to be drawn: exactly where the page left room for it. */
function boxOf(node, page) {
  const { left, top } = node.getBoundingClientRect();
  const size = parseFloat(getComputedStyle(node).fontSize);
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.font = `500 ${size}px "Rubik Variable", sans-serif`;
  return { left: left - page.left, base: top - page.top + ctx.measureText("0").fontBoundingBoxAscent, size, advance: size * DIGIT };
}

function Ending({ race, again }) {
  const [settling, setSettling] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setSettling(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);
  const poster = racePoster({ race, name: null });
  const words = race.me.bestStreak;
  return (
    <>
      <div className="burn-poster"><Poster about={poster} className="w-full" /></div>
      <p role="status">{Math.round(race.me.accuracy)}% right{words > 1 ? `, ${words} clean words in a row` : ""}. Now do it against a person.</p>
      <div className="burn-buttons" data-settling={settling || undefined}>
        <RaceSomeone>Race someone your speed</RaceSomeone>
        <CopyButton what="image" k="C" icon={<Image01Icon size={18} />} run={() => sharePoster(poster)} />
        <button type="button" className="race-btn" data-quiet onClick={again}>Try again <Key k="T" /></button>
      </div>
    </>
  );
}

function titleOf(phase, passed) {
  if (phase !== "finished") return "How fast can you type?";
  if (passed === FACES.length) return "Nobody left to pass";
  return passed ? `You passed ${passed} of ${FACES.length}` : "That is your number to beat";
}

/** 6. One question, and a number that burns as fast as you type. */
export function Burn() {
  const nodes = useRef({});
  const node = (name) => (element) => { nodes.current[name] = element; };
  const run = useRef({ wpm: 0, shown: 0, readAt: 0, lastKey: -Infinity, nextSpark: 0, passed: new Set() });
  const sky = useRef(null);
  const [passed, setPassed] = useState(0);

  const place = (text) => {
    const { number } = nodes.current;
    if (number.textContent === text) return;
    number.textContent = text;
    number.style.setProperty("--digits", text.length);
    sky.current?.show(text);
  };

  /** The letter you typed flies up and lands in the number. */
  const fly = ({ char, x, y }) => {
    run.current.lastKey = performance.now();
    const { number, letters } = nodes.current;
    const width = number.offsetWidth;
    const to = { x: number.offsetLeft + width * (0.12 + Math.random() * 0.76), y: number.offsetTop + number.offsetHeight * (0.3 + Math.random() * 0.45) };
    if (isCalm() || char === " ") return;
    const letter = letters.children[(run.current.letter = ((run.current.letter ?? 0) + 1) % letters.children.length)];
    letter.textContent = char;
    letter.getAnimations().forEach((animation) => animation.cancel());
    const bend = (x + to.x) / 2 + (Math.random() - 0.5) * 160;
    const flight = letter.animate([
      { transform: `translate(${x}px, ${y}px) scale(1)`, opacity: 1, easing: "cubic-bezier(0.2, 0.6, 0.4, 1)" },
      { transform: `translate(${bend}px, ${y + (to.y - y) * 0.62}px) scale(0.85) rotate(${(Math.random() - 0.5) * 40}deg)`, opacity: 1, offset: 0.55, easing: "cubic-bezier(0.6, 0, 0.9, 0.5)" },
      { transform: `translate(${to.x}px, ${to.y}px) scale(0.3)`, opacity: 0.4 },
    ], { duration: FLY_MS });
    flight.onfinish = () => sky.current?.hit(to.x, to.y);
  };

  const game = useTry({
    alone: true,
    look: "belt",
    size: wordSize,
    onKey: fly,
    onFrame: ({ race, elapsed, left, now, dt }) => {
      const at = run.current;
      const waiting = race.phase === "ready";
      if (waiting) {
        at.wpm = 0;
        place("??");
      } else if (race.phase === "finished" || (elapsed > 900 && now - at.readAt > READOUT_MS)) {
        at.readAt = now;
        at.wpm = race.me.wpm(elapsed);
        place(String(Math.round(at.wpm)));
      }
      const { clock } = nodes.current;
      if (clock && race.phase === "racing" && clock.textContent !== String(left)) clock.textContent = String(left);
      at.shown += (at.wpm - at.shown) * (1 - Math.exp(-6 * dt));
      nodes.current.me.style.transform = `translateX(${Math.min(1, at.shown / TOP_WPM) * 100}cqw)`;
      FACES.forEach(([name, wpm]) => {
        const behind = !waiting && at.shown >= wpm;
        const face = nodes.current[name];
        if (face.hasAttribute("data-passed") === behind) return;
        face.toggleAttribute("data-passed", behind);
        if (!behind || at.passed.has(name)) return;
        at.passed.add(name);
        if (race.phase === "racing") passSound();
        if (!isCalm()) face.firstElementChild.animate([{ transform: "none" }, { transform: "translateY(-14px) rotate(-14deg)" }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
      });
      if (waiting && now > at.nextSpark && sky.current?.box) {
        // nobody typing yet: now and then a letter lands by itself
        const { left, base, size } = sky.current.box;
        at.nextSpark = now + 700 + Math.random() * 900;
        sky.current.hit(left + size * Math.random() * 1.1, base - size * Math.random() * 0.7);
      }
      const typing = now - at.lastKey < 900;
      const over = race.phase === "finished";
      const heat = waiting ? 0.28 : Math.min(1, at.wpm / 90) * (typing || over ? 1 : 0.55);
      sky.current?.burn(dt, { heat, power: typing && !over ? 0.2 + heat * 0.35 : 0.05, still: isCalm() });
    },
  });
  const { race, phase, again } = game;

  useEffect(() => {
    const { sky: host, number, stage } = nodes.current;
    const canvas = host.appendChild(document.createElement("canvas"));
    const light = NumberSky.on(canvas);
    sky.current = light;
    if (!light) return () => canvas.remove(); // no WebGL: the number is simply written there
    const page = host.closest(".idea");
    const resize = () => {
      const all = page.getBoundingClientRect();
      const line = stage.getBoundingClientRect();
      light.place(all.width, all.height, { box: boxOf(number, all), line: (line.top + line.bottom) / 2 - all.top });
    };
    const point = ({ clientX, clientY, pointerType }) => { if (pointerType === "mouse") light.point(clientX, clientY); };
    const observer = new ResizeObserver(resize);
    let gone = false;
    document.fonts.load('500 48px "Rubik Variable"').catch(() => {}).then(() => {
      if (gone) return;
      light.show(number.textContent);
      resize();
      page.dataset.lit = "";
      observer.observe(page);
      observer.observe(number.parentElement);
    });
    window.addEventListener("pointermove", point);
    return () => {
      gone = true;
      sky.current = null;
      observer.disconnect();
      window.removeEventListener("pointermove", point);
      delete page.dataset.lit;
      light.destroy();
      canvas.remove();
    };
  }, []);

  useEffect(() => {
    if (phase === "ready") run.current.passed.clear();
    if (phase !== "finished") return;
    const wpm = race.me.wpm(race.durationMs);
    rememberSpeed(wpm);
    setPassed(FACES.filter(([, speed]) => wpm >= speed).length);
  }, [phase, race]);

  const over = phase === "finished";
  return (
    <Frame game={game} name="burn">
      <div className="idea-sky" ref={node("sky")} aria-hidden="true" />
      <div className="burn-top">
        <h1>{titleOf(phase, passed)}</h1>
        <p className="burn-number"><b ref={node("number")}>??</b> <span>wpm</span></p>
      </div>
      <div className="burn-line" aria-hidden="true">
        <div>
          {FACES.map(([name, wpm]) => (
            <span key={name} ref={node(name)} className="burn-face" style={{ left: `${(wpm / TOP_WPM) * 100}%` }}><UserAvatar username={name} className="size-(--face)" /><em>{wpm}</em></span>
          ))}
          <span ref={node("me")} className="burn-me"><i /><em>You</em></span>
        </div>
      </div>
      <div className="idea-stage" ref={(element) => { game.part("stage")(element); node("stage")(element); }} aria-hidden="true" />
      <div className="idea-foot burn-foot">
        {over ? <Ending race={race} again={again} /> : (
          <>
            {phase === "ready" ? <p>Type the words. You have 15 seconds, and it starts with your first letter.</p> : <p role="timer"><b ref={node("clock")} className="font-medium text-foreground">15</b> seconds left</p>}
            <div className="burn-buttons"><RaceSomeone /></div>
          </>
        )}
      </div>
      <div className="burn-letters" ref={node("letters")} aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <span key={i} />)}</div>
    </Frame>
  );
}
