import { useCallback, useEffect, useRef, useState } from "react";
import { Image01Icon } from "hugeicons-react";
import { Link, useLocation } from "react-router-dom";
import { Logo } from "@/components/brand/logo";
import { ColorPicker } from "@/components/ui/color-picker";
import { CopyButton } from "@/components/ui/copy-button";
import { Key } from "@/components/ui/key";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useAuth } from "@/hooks/useAuth";
import { useDevice } from "@/hooks/useDevice";
import { rememberSpeed } from "@/lib/session";
import { racePoster, sharePoster } from "@/lib/share";
import { isCalm } from "@/race/motion";
import { ThumbBoard } from "@/race/ThumbBoard";
import { passSound } from "@/sound/race";
import { AuthPanel } from "./AuthPanel";
import { ForgotPanel } from "./ForgotPanel";
import { GamesPlayed } from "./GamesPlayed";
import { NumberSky } from "./number-sky";
import { useAuthActions } from "./useAuthActions";
import { useTry } from "./useTry";
import "@/race/button.css";
import "@/race/tape.css";
import "./front.css";

const VIEWS = { "/signin": "signin", "/signup": "signup", "/forgot-password": "forgot" };
const FACES = [["juniper", 30], ["otto", 45], ["river", 60], ["nova", 80], ["biscuit", 100]]; // words a minute
const TOP_WPM = 115; // the end of their line
const DIGIT = 0.62; // the room for one digit, in letter heights; front.css has it too
const READOUT_MS = 320;
const FIRST_READOUT_MS = 900; // before that it would be all over the place
const TYPING_MS = 900; // since the last key
const SETTLE_MS = 900; // when the time is up the fingers go on for a moment
const wordSize = (width) => Math.min(68, Math.max(32, width * 0.045));

/** Where the digits go: exactly where the page left room for them. */
function boxOf(node, page) {
  const { left, top } = node.getBoundingClientRect();
  const size = parseFloat(getComputedStyle(node).fontSize);
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.font = `500 ${size}px "Rubik Variable", sans-serif`;
  return { left: left - page.left, base: top - page.top + ctx.measureText("0").fontBoundingBoxAscent, size, advance: size * DIGIT };
}

function titleOf({ landing, over, passed }) {
  if (!over) return "How fast can you type?";
  if (!landing) return "Now race someone your speed";
  if (passed === FACES.length) return "Nobody left to pass";
  return passed ? `You passed ${passed} of ${FACES.length}` : "That is your number to beat";
}

function Result({ race, again, to }) {
  const [settling, setSettling] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setSettling(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);
  const { accuracy, bestStreak } = race.me;
  return (
    <>
      <p role="status">{Math.round(accuracy)}% right{bestStreak > 1 ? `, ${bestStreak} clean words in a row` : ""}. Now do it against a person.</p>
      <div className="front-buttons" data-settling={settling || undefined}>
        <Link className="race-btn" to={to}>Race someone your speed <Key k="Enter" /></Link>
        <CopyButton what="image" k="C" icon={<Image01Icon size={18} />} run={() => sharePoster(racePoster({ race, name: null }))} />
        <button type="button" className="race-btn" data-quiet onClick={again}>Try again <Key k="T" /></button>
      </div>
    </>
  );
}

/** The front door: landing, sign in, sign up and a lost password share one number, so it is still there when you sign up. */
export default function Front() {
  const { pathname } = useLocation();
  const view = VIEWS[pathname] ?? "landing";
  const landing = view === "landing";
  const { state: { currentUser, loading } } = useAuth();
  const actions = useAuthActions();
  const thumbs = useDevice() === "thumbs";
  const [username, setUsername] = useState("");
  const [passed, setPassed] = useState(0);
  const nodes = useRef({}); // what the loop writes to
  const node = (name) => (element) => { nodes.current[name] = element; };
  const run = useRef({ wpm: 0, shown: 0, readAt: 0, lastKey: -Infinity, nextStrike: 0, passed: new Set() });
  const sky = useRef(null);
  const place = useRef(null);

  const write = (text) => {
    const { number } = nodes.current;
    if (number.textContent === text) return;
    number.textContent = text;
    number.style.setProperty("--digits", text.length);
    sky.current?.show(text);
  };
  const strike = useCallback(() => sky.current?.strike(), []);

  const { race, phase, root, stage, press, again } = useTry({
    enabled: landing,
    thumbs,
    size: wordSize,
    onKey: () => {
      run.current.lastKey = performance.now();
      strike();
    },
    onFrame: ({ race: { me, phase: stateNow }, elapsed, left, now, dt }) => {
      const at = run.current;
      const { clock, me: marker } = nodes.current;
      const waiting = stateNow === "ready";
      const over = stateNow === "finished";
      if (waiting) {
        at.wpm = 0;
        write("??");
      } else if (over || (elapsed > FIRST_READOUT_MS && now - at.readAt > READOUT_MS)) {
        at.readAt = now;
        at.wpm = me.wpm(elapsed);
        write(String(Math.round(at.wpm)));
      }
      if (clock && clock.textContent !== String(left)) clock.textContent = String(left);

      at.shown += (at.wpm - at.shown) * (1 - Math.exp(-6 * dt));
      marker.style.transform = `translateX(${Math.min(1, at.shown / TOP_WPM) * 100}cqw)`;
      FACES.forEach(([name, wpm]) => {
        const face = nodes.current[name];
        const behind = !waiting && at.shown >= wpm;
        if (face.hasAttribute("data-passed") === behind) return;
        face.toggleAttribute("data-passed", behind);
        if (!behind || at.passed.has(name)) return;
        at.passed.add(name);
        if (!over) passSound();
        if (!isCalm()) face.firstElementChild.animate([{ transform: "none" }, { transform: "translateY(-14px) rotate(-14deg)" }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
      });

      if (waiting && now > at.nextStrike) {
        at.nextStrike = now + 700 + Math.random() * 900; // it is never quite still
        strike();
      }
      const typing = !over && now - at.lastKey < TYPING_MS;
      const heat = waiting ? 0.28 : Math.min(1, at.wpm / 90) * (typing || over ? 1 : 0.55);
      sky.current?.burn(dt, { heat, power: typing ? 0.2 + heat * 0.35 : 0.05, still: isCalm() });
    },
  });
  const over = phase === "finished";

  useEffect(() => {
    const page = root.current;
    const line = stage.current;
    const { sky: host, number } = nodes.current;
    const canvas = host.appendChild(document.createElement("canvas"));
    const light = NumberSky.on(canvas);
    if (!light) return () => canvas.remove(); // no WebGL: the number is simply written there
    sky.current = light;
    place.current = () => {
      const all = page.getBoundingClientRect();
      const { top, bottom } = line.getBoundingClientRect();
      light.place(all.width, all.height, { box: boxOf(number, all), line: (top + bottom) / 2 - all.top });
    };
    const point = ({ clientX, clientY, pointerType }) => { if (pointerType === "mouse") light.point(clientX, clientY); };
    const observer = new ResizeObserver(() => place.current());
    let gone = false;
    document.fonts.load('500 48px "Rubik Variable"').catch(() => {}).then(() => {
      if (gone) return;
      light.show(number.textContent);
      place.current();
      page.dataset.lit = "";
      observer.observe(page);
      observer.observe(number.parentElement);
    });
    window.addEventListener("pointermove", point);
    return () => {
      gone = true;
      sky.current = place.current = null;
      observer.disconnect();
      window.removeEventListener("pointermove", point);
      delete page.dataset.lit;
      light.destroy();
      canvas.remove();
    };
  }, [root, stage]);
  // it can be somewhere else on the sign in pages, without being another size
  useEffect(() => { if (sky.current?.box) place.current(); }, [view, phase]);

  useEffect(() => {
    if (phase === "ready") run.current.passed.clear();
    if (phase !== "finished") return;
    const wpm = race.me.wpm(race.durationMs);
    rememberSpeed(wpm);
    setPassed(FACES.filter(([, speed]) => Math.round(wpm) >= speed).length);
  }, [phase, race]);

  // an error belongs to the page it happened on
  const { clearError } = actions;
  useEffect(() => clearError, [view, clearError]);

  const signedIn = Boolean(currentUser);
  const toRace = signedIn || loading ? "/play" : "/signup";
  const Title = landing ? "h1" : "p"; // the panel has a title of its own
  return (
    <div ref={root} className="front" data-view={view} data-phase={phase} data-thumbs={thumbs || undefined}>
      <div className="front-sky" ref={node("sky")} aria-hidden="true" />

      <header className="front-top">
        <Link to="/" aria-label="typiks home"><Logo markClassName="size-5" /></Link>
        <span className="front-color" data-hot><ColorPicker /><Key k="2" /></span>
        <Link to={landing ? (signedIn ? "/play" : "/signin") : "/"}>
          {landing ? (signedIn ? "Play" : "Sign in") : "Back"} <Key k={landing ? "1" : "Escape"} />
        </Link>
      </header>

      <div className="front-ask">
        <Title>{titleOf({ landing, over, passed })}</Title>
        <p className="front-number"><b ref={node("number")}>??</b> <span>wpm</span></p>
      </div>
      <div className="front-line" aria-hidden="true">
        <div>
          {FACES.map(([name, wpm]) => (
            <span key={name} ref={node(name)} className="front-face" style={{ left: `${(wpm / TOP_WPM) * 100}%` }}><UserAvatar username={name} className="size-(--face)" /><em>{wpm}</em></span>
          ))}
          <span ref={node("me")} className="front-me"><i /><em>You</em></span>
        </div>
      </div>
      <div ref={stage} className="front-words" aria-hidden="true" />
      <div className="front-foot">
        {landing && over ? <Result race={race} again={again} to={toRace} /> : null}
        {landing && !over ? (
          <>
            {phase === "ready" ? <p>Start typing. You have 15 seconds.</p> : <p role="timer"><b ref={node("clock")} className="font-medium text-foreground">15</b> seconds left</p>}
            <div className="front-buttons"><Link className="race-btn" to={toRace}>Race a person <Key k="Enter" /></Link></div>
          </>
        ) : null}
        {landing ? <GamesPlayed /> : null}
      </div>

      {landing ? null : (
        <main className="front-side" onInput={strike}>
          {view === "forgot" ? <ForgotPanel actions={actions} /> : <AuthPanel key={view} mode={view} actions={actions} username={username} onUsername={setUsername} />}
        </main>
      )}
      {landing && thumbs ? <ThumbBoard onPress={press} hint={phase === "ready" ? race.text[0] : undefined} /> : null}
    </div>
  );
}
