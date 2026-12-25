import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Logo } from "@/components/brand/logo";
import { ColorPicker } from "@/components/ui/color-picker";
import { Key } from "@/components/ui/key";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useAuth } from "@/hooks/useAuth";
import { usePreferences } from "@/hooks/usePreferences";
import { ACCENTS } from "@/lib/accents";
import { LookPreview } from "@/race/LookPreview";
import { isCalm } from "@/race/motion";
import { ThumbBoard } from "@/race/ThumbBoard";
import { Duet } from "./Duet";
import { Hands } from "./hands";
import { useTry } from "./useTry";
import "@/race/button.css";
import "@/race/tape.css";
import "../front.css";
import "./ideas.css";

const THEIRS = "#ffab5e";
const say = (node, text) => { if (node && node.textContent !== text) node.textContent = text; };

function Top({ signedIn }) {
  return (
    <header className="front-top">
      <Link to="/" aria-label="typiks home"><Logo markClassName="size-5" /></Link>
      <span className="front-color" data-hot><ColorPicker /><Key k="8" /></span>
      <Link to={signedIn ? "/play" : "/signin"}>{signedIn ? "Play" : "Sign in"} <Key k="9" /></Link>
    </header>
  );
}

function RaceSomeone() {
  const { state: { currentUser, loading } } = useAuth();
  return <Link className="race-btn" to={currentUser || loading ? "/play" : "/signup"}>Race a person <Key k="Enter" /></Link>;
}

/** What to press, before the try-out and after it. */
function Actions({ game, about }) {
  const { race, phase, again } = game;
  const [settling, setSettling] = useState(false);
  useEffect(() => {
    if (phase !== "finished") return undefined;
    setSettling(true); // the fingers go on for a moment
    const timer = setTimeout(() => setSettling(false), 900);
    return () => clearTimeout(timer);
  }, [phase]);
  const over = phase === "finished";
  const mine = Math.round(race.me.wpm(race.durationMs));
  const theirs = Math.round(race.rival.wpm(race.durationMs));
  let line = about;
  if (over) line = `You typed ${mine} words a minute, the computer ${theirs}. Now race someone your speed.`;
  if (phase === "racing") line = "\u00a0";
  return (
    <div className="idea-actions">
      <p role="status">{line}</p>
      <div data-settling={settling || undefined}>
        <RaceSomeone />
        {over ? <button type="button" className="race-btn" data-quiet onClick={again}>Try again <Key k="T" /></button> : null}
      </div>
    </div>
  );
}

function Frame({ game, name, children }) {
  const { state: { currentUser } } = useAuth();
  const thumbs = Boolean(game?.thumbs);
  return (
    <div ref={game?.part("root")} className={`front idea idea-${name}`} data-phase={game?.phase} data-thumbs={thumbs || undefined}>
      <Top signedIn={Boolean(currentUser)} />
      {children}
      {thumbs ? <ThumbBoard onPress={game.press} hint={game.phase === "ready" ? game.race.text[0] : undefined} /> : null}
    </div>
  );
}

const Stage = ({ game, flag }) => (
  <div className="idea-stage" ref={game.part("stage")} aria-hidden="true">
    {flag ? <div className="race-flag" ref={game.part("flag")}><UserAvatar username="Pacer" size="sm" /></div> : null}
  </div>
);

/** 1. The landing is a race. */
function LiveRace() {
  const clock = useRef(null);
  const lead = useRef(null);
  const game = useTry({
    onFrame: ({ race, lead: by, left }) => {
      say(clock.current, String(left));
      say(lead.current, race.phase === "ready" ? "seconds" : by === 0 ? "Level" : `${Math.abs(by)} ${by > 0 ? "ahead" : "behind"}`);
    },
  });
  return (
    <Frame game={game} name="live">
      <div className="idea-sky" ref={game.part("sky")} aria-hidden="true" />
      <h1>Type faster than a stranger</h1>
      <Stage game={game} flag />
      <div className="idea-foot">
        <Actions game={game} about="Type the words to push the other light back" />
        <p className="idea-clock"><b ref={clock}>15</b> <span ref={lead}>seconds</span></p>
      </div>
    </Frame>
  );
}

/** 2. Somebody is on the other side. */
function Reach() {
  const { accent } = usePreferences();
  const canvas = useRef(null);
  const hands = useRef(null);
  const reach = useRef({ mine: 0, theirs: 0 });
  useEffect(() => { hands.current = new Hands(canvas.current, ACCENTS[accent].color, THEIRS); }, [accent]);
  const game = useTry({
    look: "belt",
    onFrame: ({ race, lead, now, dt }) => {
      const at = reach.current;
      const idle = race.phase === "ready" && !isCalm();
      const breath = idle ? 0.5 - 0.5 * Math.cos(now / 1500) : 0;
      const push = Math.tanh(lead / 12);
      const ease = 1 - Math.exp(-5 * dt);
      at.mine += ((idle ? breath : 0.35 + 0.65 * push) - at.mine) * ease;
      at.theirs += ((idle ? breath : 0.35 - 0.65 * push) - at.theirs) * ease;
      hands.current?.draw(at.mine, at.theirs);
    },
  });
  return (
    <Frame game={game} name="reach">
      <canvas ref={canvas} className="idea-hands" aria-hidden="true" />
      <h1>There is a person on the other side</h1>
      <Stage game={game} flag />
      <div className="idea-foot"><Actions game={game} about="Same words, 15 seconds, whoever types more wins. Try it on the computer first." /></div>
    </Frame>
  );
}

const STRANGERS = ["river", "mango", "otto", "juniper", "pixel", "sable", "comet", "fig", "wren", "biscuit", "nova", "tundra"];

/** 3. You against anyone. */
function Faces() {
  const [who, setWho] = useState(0);
  const mine = useRef(null);
  const theirs = useRef(null);
  const last = useRef(0);
  const bump = (node) => {
    if (!isCalm()) node?.firstElementChild.animate([{ transform: "scale(1.06, 0.93)" }, { transform: "none" }], { duration: 160, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  };
  const game = useTry({
    onKey: () => bump(mine.current),
    onFrame: ({ race, lead }) => {
      const by = race.phase === "ready" ? 0 : Math.tanh(lead / 12);
      mine.current.style.transform = `scale(${1 + by * 0.28})`;
      theirs.current.style.transform = `scale(${1 - by * 0.28})`;
      if (race.rival.count !== last.current) bump(theirs.current);
      last.current = race.rival.count;
    },
  });
  const waiting = game.phase === "ready";
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(() => setWho((now) => (now + 1) % STRANGERS.length), 1400);
    return () => clearInterval(timer);
  }, [waiting]);
  return (
    <Frame game={game} name="faces">
      <div className="idea-sky" ref={game.part("sky")} aria-hidden="true" />
      <div className="idea-versus" aria-hidden="true">
        <div ref={mine} className="idea-face"><UserAvatar username="you" className="size-full rounded-none" /></div>
        <div ref={theirs} className="idea-face"><span key={who} className="idea-stranger"><UserAvatar username={STRANGERS[who]} className="size-full rounded-none" /></span></div>
      </div>
      <h1>You against anyone</h1>
      <Stage game={game} flag />
      <div className="idea-foot"><Actions game={game} about="A 15 second typing race. Start typing and watch your face." /></div>
    </Frame>
  );
}

/** 4. One question. */
function HowFast() {
  const number = useRef(null);
  const readAt = useRef(0);
  const game = useTry({
    look: "belt",
    size: (width) => Math.min(76, Math.max(34, width * 0.05)),
    onFrame: ({ race, elapsed, now }) => {
      if (race.phase === "racing" && (elapsed < 1200 || now - readAt.current < 200)) return;
      readAt.current = now;
      say(number.current, race.phase === "ready" ? "??" : String(Math.round(race.me.wpm(elapsed))));
    },
  });
  return (
    <Frame game={game} name="fast">
      <div className="idea-sky" ref={game.part("sky")} aria-hidden="true" />
      <div className="idea-number">
        <h1>How fast can you type?</h1>
        <p><b ref={number}>??</b> <span>wpm</span></p>
      </div>
      <Stage game={game} />
      <div className="idea-foot"><Actions game={game} about="Type for 15 seconds to find out. Then race someone as fast as you." /></div>
    </Frame>
  );
}

/** 5. The game itself, in a window. */
function Show() {
  return (
    <Frame name="show">
      <Duet className="idea-duet" />
      <div className="idea-pitch">
        <h1>A typing race against a real person</h1>
        <p>Same words, 15 seconds. Whoever types more wins.</p>
        <RaceSomeone />
      </div>
      <div className="idea-window" aria-hidden="true">
        <LookPreview look="push" rival="river" playing className="rounded-none" />
        <div className="idea-names"><span><UserAvatar username="you" />You</span><span>Them<UserAvatar username="river" /></span></div>
      </div>
    </Frame>
  );
}

const IDEAS = [LiveRace, Reach, Faces, HowFast, Show];

/** Landings to choose from, at /ideas/1 to /ideas/5. */
export default function Ideas() {
  const n = Math.min(IDEAS.length, Math.max(1, Number(useParams().n) || 1));
  const Idea = IDEAS[n - 1];
  return (
    <>
      <Idea key={n} />
      <nav className="idea-switch" aria-label="Ideas">
        {IDEAS.map((_, i) => <Link key={i} to={`/ideas/${i + 1}`} aria-current={n === i + 1 ? "page" : undefined}>{i + 1}<Key k={String(i + 1)} hidden /></Link>)}
      </nav>
    </>
  );
}
