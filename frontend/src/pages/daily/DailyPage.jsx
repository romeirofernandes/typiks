import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Page, PageNote } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { RankList } from "@/components/ui/rank-list";
import { useDaily } from "@/hooks/useDaily";
import { useDevice } from "@/hooks/useDevice";
import { useMe } from "@/hooks/useMe";
import { shareDaily } from "@/lib/share";
import { RANKED_SECONDS, wpmOf } from "@shared/race.js";
import "@/race/button.css";

const speedOf = (letters) => wpmOf(letters, RANKED_SECONDS * 1000);
const people = (count) => (count === 1 ? "1 person has" : `${count} people have`);

function useTimeLeft(endsAt, onOver) {
  const [now, setNow] = useState(Date.now);
  const left = endsAt - now;
  const over = left <= 0;
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => { if (over) onOver(); }, [over, onOver]);
  const minutes = Math.max(1, Math.ceil(left / 60_000));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

function Mine({ board, left }) {
  const { me, started, total, streak } = board;
  const thumbs = useDevice() === "thumbs";
  if (me) {
    const wpm = speedOf(me.letters);
    return (
      <>
        <p className="text-7xl font-medium leading-none tracking-tighter text-primary tabular-nums">{Math.round(wpm)}<span className="ml-2 text-xl tracking-normal text-foreground/75">wpm</span></p>
        <p className="mt-3 text-lg">Number {me.place} of {total}{streak > 1 ? `, ${streak} days in a row` : ""}</p>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="button" className="race-btn" onClick={() => shareDaily({ ...board, wpm, place: me.place })}>Share it</button>
          <p className="text-foreground/75 tabular-nums">Next race in {left}</p>
        </div>
      </>
    );
  }
  if (started) return <p className="max-w-prose text-lg text-pretty">You started today&rsquo;s race and did not finish it. The next one is in <span className="tabular-nums">{left}</span>.</p>;
  return (
    <>
      <p className="max-w-prose text-lg text-pretty">Everyone gets the same words today, and you get one try. {total ? `${people(total)} raced it so far.` : "Nobody has raced it yet."}{streak > 1 ? ` You are on ${streak} days in a row.` : ""}</p>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link className="race-btn" to="/race/daily">Race today&rsquo;s words</Link>
        <p className="text-foreground/75 tabular-nums">{left} left{thumbs ? ", on phones" : ""}</p>
      </div>
    </>
  );
}

function Today({ board, onOver }) {
  const { data: me } = useMe();
  const left = useTimeLeft(board.endsAt, onOver);
  return (
    <>
      <section className="mb-8 rounded-3xl bg-card/95 p-6 lg:p-8"><Mine board={board} left={left} /></section>
      {board.top.length ? (
        <>
          <h2 className="mb-3 px-1 text-lg font-medium">Today so far</h2>
          <RankList me={me?.username} unit="wpm" rows={board.top.map(({ username, letters, accuracy }) => ({ name: username, value: Math.round(speedOf(letters)), note: `${Math.round(accuracy)}% right` }))} />
        </>
      ) : null}
    </>
  );
}

export default function DailyPage() {
  const { data: board, isError, refetch } = useDaily();
  return (
    <Page title="Daily race">
      {board ? <Today board={board} onOver={refetch} /> : null}
      {isError && !board ? <PageNote action={<Button onClick={() => refetch()}>Try again</Button>}>We could not load today&rsquo;s race.</PageNote> : null}
    </Page>
  );
}
