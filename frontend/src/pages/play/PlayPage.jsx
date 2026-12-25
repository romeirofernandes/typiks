import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { DotLoader } from "@/components/ui/dot-loader";
import { Key } from "@/components/ui/key";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useDaily } from "@/hooks/useDaily";
import { useDevice } from "@/hooks/useDevice";
import { useFriends, useRaceFriend } from "@/hooks/useFriends";
import { useMe } from "@/hooks/useMe";
import { isBanned, reminderOf } from "@/lib/standing";
import { loadKeySounds } from "@/sound/keys";
import { LiveRacePage, SoloRacePage } from "../pages";
import { useRaceSearch } from "./useRaceSearch";
import { WarmUp } from "./WarmUp";
import "./play.css";

const loadRace = () => [LiveRacePage, SoloRacePage].forEach((part) => part.load().catch(() => {}));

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
        {here.map(({ id, username }, i) => (
          <li key={id}>
            <button type="button" disabled={asking} onClick={() => ask(id)} aria-label={`Race ${username}`}><UserAvatar username={username} size="sm" />{username} <Key k={String(6 + i)} /></button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Where you wait for a race, typing. The words are there to warm up on, before you look for someone and while you do. */
export default function PlayPage() {
  const { state } = useLocation();
  const thumbs = useDevice() === "thumbs";
  const { data: me } = useMe();
  const { searching, problem, start, cancel } = useRaceSearch({ speed: me?.speed, now: Boolean(state?.search) });
  const [warming, setWarming] = useState(false); // on a phone: our keyboard is up
  const board = thumbs && (warming || searching);
  const words = useRef(null);

  useEffect(() => {
    // the race itself should be there before anyone has found you
    const timer = setTimeout(() => { loadRace(); loadKeySounds(); }, 300);
    return () => clearTimeout(timer);
  }, []);

  // you can type from the moment you are here, and after pressing a button that is then gone
  useEffect(() => words.current?.focus({ preventScroll: true }), [searching]);

  return (
    <div className="play" data-board={board || undefined}>
      <header><Best me={me} /></header>
      <div className="play-middle">
        <h1 className="sr-only">Play</h1>
        <WarmUp ref={words} thumbs={thumbs} open={board} onOpen={() => setWarming(true)} />
        <div className="play-actions">
          {searching ? (
            <>
              <div className="play-looking" role="status"><DotLoader aria-hidden="true" className="gap-px" dotClassName="size-1" /><span>Looking for someone<span className="max-sm:hidden"> your speed</span></span></div>
              <button type="button" className="play-quiet" onClick={cancel}>Cancel <Key k="Escape" /></button>
            </>
          ) : (
            <>
              <button type="button" className="race-btn play-main" onClick={start}>Race a person <Key k="Enter" /></button>
              {thumbs ? <button type="button" className="play-quiet" onClick={() => setWarming(!warming)}>{warming ? "Done" : "Warm up"}</button> : null}
            </>
          )}
        </div>
        <p className="play-problem" role="alert">{(isBanned(me?.standing) ? null : problem) ?? reminderOf(me?.standing)}</p>
      </div>
      <footer><Today /><Here /></footer>
    </div>
  );
}
