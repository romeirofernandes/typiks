import { Fragment, Suspense, lazy, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Logo } from "@/components/brand/logo";
import { useAuth } from "@/hooks/useAuth";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { AuthPanel } from "./AuthPanel";
import { ThumbBoard } from "./ThumbBoard";
import { useAuthActions } from "./useAuthActions";
import { useTypeRun } from "./useTypeRun";
import "./shove.css";

// The 3D is big, so the words and the buttons never wait for it.
const ShoveScene = lazy(() => import("./scene/ShoveScene"));

const VIEWS = { "/signin": "signin", "/signup": "signup" };
const NO_FIELD = { name: null, length: 0 };
// Thumbs are about half as fast as hands, so phones get a shorter line and a bot to match.
const RACES = {
  hands: { text: "type hard enough and they fall off the desk", bot: 65 },
  thumbs: { text: "thumb them off the desk", bot: 35 },
};
const THUMBS = "(pointer: coarse) and (max-width: 899px) and (min-height: 540px)";

/** The sentence, big, as the thing you type. */
function Sentence({ text, run, win, lose }) {
  if (run.status === "done" && win) {
    return <p className="scene-line" aria-hidden="true">{run.won ? win : lose}</p>;
  }
  let at = 0;
  return (
    <p className="scene-line" aria-hidden="true">
      {text.split(" ").map((word, w) => {
        const start = at;
        at += word.length + 1;
        return (
          <Fragment key={w}>
          {w ? " " : null}
          <span className="scene-word">
            {word.split("").map((char, i) => (
              <span
                key={i}
                data-typed={start + i < run.index || undefined}
                data-caret={start + i === run.index || undefined}
                data-wrong={(start + i === run.index && run.wrong) || undefined}
              >
                {char}
              </span>
            ))}
            {/* the space after a word is typed too, so it needs somewhere to show the caret */}
            {start + word.length === run.index && !run.won ? <span className="scene-space" data-caret data-wrong={run.wrong || undefined} /> : null}
          </span>
          </Fragment>
        );
      })}
    </p>
  );
}


function RaceButton({ signedIn, actions }) {
  if (signedIn) return <Link className="front-btn front-btn-main" to="/start-game">Race a person</Link>;
  return (
    <button type="button" className="front-btn front-btn-main" onClick={actions.guest} disabled={Boolean(actions.pending)}>
      {actions.pending === "guest" ? "Finding someone" : "Race a person"}
    </button>
  );
}

const letters = (n) => `${n}\u00a0${n === 1 ? "letter" : "letters"}`;

/** The front door: landing, sign in and sign up are one scene, so moving between them never reloads it. */
export default function Shove() {
  const { pathname } = useLocation();
  const view = VIEWS[pathname] ?? "landing";
  const landing = view === "landing";
  const { state: { currentUser } } = useAuth();
  const signedIn = Boolean(currentUser);
  const actions = useAuthActions();
  const [username, setUsername] = useState("");
  const [field, setField] = useState(NO_FIELD);
  const inputRef = useRef(null);

  const thumbs = useMediaQuery(THUMBS);
  const { text, bot } = RACES[thumbs ? "thumbs" : "hands"];
  const { run, reset, press, ghostChars, inputProps } = useTypeRun({ text, ghostWpm: bot, enabled: landing });
  const done = run.status === "done";
  const wpm = (n) => `${n}\u00a0wpm`;
  const track = (event) => {
    if (event.target.name) setField({ name: event.target.name, length: event.target.value.length });
  };
  const live = {
    landing, view, run, field, thumbs: thumbs && landing,
    // how many letters ahead of the bot you are
    lead: () => run.index - Math.min(text.length, ghostChars()),
    name: username.trim().slice(0, 14), error: Boolean(actions.error), pending: Boolean(actions.pending),
  };

  return (
    <div
      className="front scene shove"
      data-view={view}
      data-run={landing ? run.status : undefined}
      onClick={(event) => {
        if (landing && !event.target.closest("a, button")) inputRef.current?.focus({ preventScroll: true });
      }}
    >
      <Suspense fallback={null}><ShoveScene live={live} /></Suspense>
      {landing ? <Sentence text={text} run={run} win="and they’re gone" lose="mind the drop" /> : null}

      {landing ? <p className="front-turn">Turn your phone upright and your thumbs can race.</p> : null}

      <header className="front-top">
        <Link to="/" aria-label="typiks home"><Logo markClassName="size-5" /></Link>
        <Link to={landing ? (signedIn ? "/dashboard" : "/signin") : "/"}>
          {landing ? (signedIn ? "Dashboard" : "Sign in") : "Back"}
        </Link>
      </header>

      {!landing ? (
        <main className="scene-auth" onFocus={track} onInput={track} onBlur={() => setField((last) => ({ ...last, name: null }))}>
          <AuthPanel key={view} mode={view} actions={actions} username={username} onUsername={setUsername} />
        </main>
      ) : thumbs ? (
        <main className="thumbs">
          <h1 className="sr-only">typiks, live 1v1 typing races. Type to play: {text}</h1>
          <div className="thumbs-play" data-away={done || undefined}>
            <div className="thumbs-start">
              <p>Your thumbs against a {wpm(bot)} bot</p>
              <RaceButton signedIn={signedIn} actions={actions} />
            </div>
            <ThumbBoard onPress={press} hint={run.status === "idle" || text[run.index] === " " ? text[run.index] : null} />
          </div>
          <div className="thumbs-end" data-away={!done || undefined}>
            <p className="thumbs-wpm"><span>{run.wpm}</span> <small>wpm</small></p>
            <p role="status">
              {!done ? "" : run.left
                ? `With your thumbs. The bot finished with you ${letters(run.left)} short.`
                : `With your thumbs, ${run.margin.toFixed(1)}s ahead of the bot. Real people are harder.`}
            </p>
            <div className="scene-actions">
              <button type="button" className="front-btn front-btn-line" onClick={reset}>Again</button>
              <RaceButton signedIn={signedIn} actions={actions} />
            </div>
          </div>
          {actions.error ? <p role="alert" className="front-error thumbs-error">{actions.error}</p> : null}
        </main>
      ) : (
        <main className="scene-foot">
          <h1 className="sr-only">typiks, live 1v1 typing races. Type to play: {text}</h1>
          <input ref={inputRef} className="front-ghost-input" tabIndex={-1} {...inputProps} />
          <p role="status">
            {!done ? `Live 1v1 typing races. Start typing to take on a ${wpm(bot)} bot.` : run.left
              ? `${wpm(run.wpm)}. A ${wpm(bot)} bot finished with you ${letters(run.left)} short.`
              : `${wpm(run.wpm)}, ${run.margin.toFixed(1)}s ahead of a ${wpm(bot)} bot. Real people are harder.`}
          </p>
          <div className="scene-actions">
            {done ? <button type="button" className="front-btn front-btn-line" onClick={reset}>Again</button> : null}
            <RaceButton signedIn={signedIn} actions={actions} />
          </div>
          {actions.error ? <p role="alert" className="front-error">{actions.error}</p> : null}
        </main>
      )}
    </div>
  );
}
