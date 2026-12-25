import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { DotLoader } from "@/components/ui/dot-loader";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useDaily } from "@/hooks/useDaily";
import { useDevice } from "@/hooks/useDevice";
import { useFriends, useRaceFriend } from "@/hooks/useFriends";
import { useMe } from "@/hooks/useMe";
import { usePageTitle } from "@/lib/hooks/use-page-title";
import { loadKeySounds } from "@/sound/keys";
import { newSeed, textFor } from "@shared/race.js";
import { useRaceSearch } from "./useRaceSearch";
import "./play.css";

const loadRace = () => Promise.all([import("./LiveRacePage"), import("./SoloRacePage")]);

function Best({ me }) {
  if (!me) return <p className="play-best" aria-hidden="true">&nbsp;</p>;
  if (me.weekBest) return <p className="play-best"><b>{Math.round(me.weekBest)} wpm</b> is your best this week</p>;
  return <p className="play-best">{me.races ? "No races yet this week" : "Type the words before they do. You have 15 seconds."}</p>;
}

function Today() {
  const { data: board } = useDaily();
  if (!board) return null;
  let text = board.total ? `Raced by ${board.total} so far. You get one try.` : "Nobody has raced it yet. You get one try.";
  if (board.me) text = `You are number ${board.me.place} of ${board.total}`;
  else if (board.started) text = "See how everyone did";
  return <Link to="/daily" className="play-today"><b>Today&rsquo;s race</b><span>{text}</span></Link>;
}

/** Friends who are here now, one press away from a race. */
function Here() {
  const { data: friends } = useFriends();
  const { ask, asking } = useRaceFriend();
  const here = friends?.filter(({ online }) => online).slice(0, 4);
  if (!here?.length) return null;
  return (
    <section className="play-here" aria-label="Friends online">
      <b>Friends online</b>
      <ul>
        {here.map(({ id, username }) => (
          <li key={id}>
            <button type="button" disabled={asking} onClick={() => ask(id)} aria-label={`Race ${username}`}><UserAvatar username={username} size="sm" />{username}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The start line of a race you have not found anyone for yet. */
export default function PlayPage() {
  usePageTitle("Play");
  const { state } = useLocation();
  const device = useDevice();
  const { data: me } = useMe();
  const { searching, problem, start, cancel } = useRaceSearch({ speed: me?.speed, now: Boolean(state?.search) });
  const [words] = useState(() => textFor(newSeed(), 15));
  const main = useRef(null);
  const wasSearching = useRef(searching);

  useEffect(() => {
    // the race itself should be there before anyone has found you
    const timer = setTimeout(() => { loadRace(); loadKeySounds(); }, 300);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "Escape" && searching) cancel();
      if (event.key !== " " || searching || event.target.closest?.("a, button, input, [role='dialog']")) return;
      event.preventDefault();
      start();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searching, start, cancel]);

  // the button you pressed is gone while we look; give the focus somewhere to be
  useEffect(() => {
    if (wasSearching.current !== searching) main.current?.focus({ preventScroll: true, focusVisible: false });
    wasSearching.current = searching;
  }, [searching]);

  return (
    <div className="play" data-searching={searching || undefined}>
      <header><Best me={me} /></header>
      <div className="play-middle">
        <h1 className="sr-only">Play</h1>
        <p className="play-words" aria-hidden="true"><i />{words}</p>
        <div className="play-actions">
          {searching ? (
            <>
              <div className="play-looking" role="status"><DotLoader aria-hidden="true" className="gap-px" dotClassName="size-1" />Looking for someone your speed</div>
              <button ref={main} type="button" className="play-quiet" onClick={cancel}>Cancel</button>
            </>
          ) : (
            <>
              <button ref={main} type="button" className="race-btn play-main" onClick={start}>Race a person {device === "keys" ? <kbd>Space</kbd> : null}</button>
              <Link to="/practice" className="play-quiet">Practice alone</Link>
            </>
          )}
        </div>
        <p className="play-problem" role="alert">{problem}</p>
      </div>
      <footer><Today /><Here /></footer>
    </div>
  );
}
