import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Logo } from "@/components/brand/logo";
import { useAuth } from "@/hooks/useAuth";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { AuthPanel } from "./AuthPanel";
import { ForgotPanel } from "./ForgotPanel";
import { GamesPlayed } from "./GamesPlayed";
import { ThumbBoard } from "@/race/ThumbBoard";
import { codeOf, keyDown, keyUp, loadKeySounds } from "@/sound/keys";
import { Machine } from "./machine/machine";
import { useAuthActions } from "./useAuthActions";
import "./front.css";

const VIEWS = { "/signin": "signin", "/signup": "signup", "/forgot-password": "forgot" };
const THUMBS = "(pointer: coarse) and (max-width: 899px) and (min-height: 540px)";

/** The front door: landing, sign in, sign up and a lost password share one machine, so moving between them never reloads it. */
export default function Front() {
  const { pathname } = useLocation();
  const view = VIEWS[pathname] ?? "landing";
  const landing = view === "landing";
  const { state: { currentUser } } = useAuth();
  const signedIn = Boolean(currentUser);
  const actions = useAuthActions();
  const thumbs = useMediaQuery(THUMBS);
  const [username, setUsername] = useState("");
  const [waiting, setWaiting] = useState("t"); // the letter the thumb keyboard should point at
  const svgRef = useRef(null);
  const machineRef = useRef(null);
  const inputRef = useRef(null);
  const softKeys = useRef(false); // on-screen keyboards do not say which key it was

  useEffect(() => {
    const machine = new Machine(svgRef.current);
    machineRef.current = machine;
    return () => machine.destroy();
  }, []);
  useEffect(() => machineRef.current.setView(view, thumbs), [view, thumbs]);

  // an error belongs to the page it happened on
  const { clearError } = actions;
  useEffect(() => clearError, [view, clearError]);

  const press = useCallback((key) => {
    const right = machineRef.current.press(key);
    setWaiting(machineRef.current.next);
    return right;
  }, []);

  useEffect(() => {
    if (!landing) return undefined;
    const onKeyDown = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat || event.isComposing) return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select")) return;
      if (event.key === " ") {
        // someone tabbing through the page still gets to press a focused button with space
        if (machineRef.current.next !== " " && event.target.closest?.("a, button")) return;
        event.preventDefault();
        press(" ");
      } else if (/^[a-z]$/i.test(event.key)) press(event.key);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [landing, press]);

  // every key clicks, like the real thing, not only the ones the belt wants
  useEffect(() => {
    if (!landing) return undefined;
    loadKeySounds();
    const onDown = (event) => {
      softKeys.current = !event.code;
      if (!event.repeat) keyDown(event.code);
    };
    const onUp = (event) => keyUp(event.code);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, [landing]);

  // Whatever you type into the form comes out of the machine too. Passwords come out blank.
  const onFormInput = ({ target, nativeEvent }) => {
    const secret = target.name === "password";
    for (const char of nativeEvent.data ?? "") machineRef.current.feed(secret ? "•" : char.toLowerCase());
  };

  const race = signedIn ? (
    <Link className="front-btn front-btn-main" to="/play">Race a person</Link>
  ) : (
    <button type="button" className="front-btn front-btn-main" onClick={actions.guest} disabled={Boolean(actions.pending)}>
      {actions.pending === "guest" ? "Finding someone" : "Race a person"}
    </button>
  );

  return (
    <div
      className="front"
      data-view={view}
      data-thumbs={(landing && thumbs) || undefined}
      onClick={(event) => {
        if (landing && !thumbs && !event.target.closest("a, button")) inputRef.current?.focus({ preventScroll: true });
      }}
    >
      <svg ref={svgRef} className="front-machine" aria-hidden="true" />

      <header className="front-top">
        <Link to="/" aria-label="typiks home"><Logo markClassName="size-5" /></Link>
        <Link to={landing ? (signedIn ? "/play" : "/signin") : "/"}>
          {landing ? (signedIn ? "Play" : "Sign in") : "Back"}
        </Link>
      </header>

      {landing ? (
        <main className="front-hero">
          <h1>Type faster than a stranger</h1>
          <p>Live 1v1 typing races. Start typing to run the belt.</p>
          {race}
          <GamesPlayed />
          {actions.error ? <p role="alert" className="front-error">{actions.error}</p> : null}
          <input
            ref={inputRef}
            className="front-ghost-input"
            tabIndex={-1}
            aria-label="Type here to run the machine"
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value=""
            onChange={(event) => {
              for (const char of event.target.value) {
                if (softKeys.current) keyDown(codeOf(char));
                press(char);
              }
            }}
          />
        </main>
      ) : (
        <main className="front-side" onInput={onFormInput} onFocus={(event) => event.target.name && machineRef.current?.feed(" ")}>
          {view === "forgot" ? <ForgotPanel actions={actions} /> : <AuthPanel key={view} mode={view} actions={actions} username={username} onUsername={setUsername} />}
        </main>
      )}
      {landing && thumbs ? <ThumbBoard onPress={press} hint={waiting} /> : null}
    </div>
  );
}
