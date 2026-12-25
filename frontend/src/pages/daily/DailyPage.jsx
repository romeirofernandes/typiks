import { useEffect, useState } from "react";
import { Image01Icon, Link01Icon } from "hugeicons-react";
import { Link } from "react-router-dom";
import { Column, Columns, Page, PageNote, Panel } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Key } from "@/components/ui/key";
import { Poster } from "@/components/ui/poster";
import { RankList } from "@/components/ui/rank-list";
import { Scroll } from "@/components/ui/scroll";
import { useDaily } from "@/hooks/useDaily";
import { useDevice } from "@/hooks/useDevice";
import { useMe } from "@/hooks/useMe";
import { dailyPoster, shareDaily, sharePoster } from "@/lib/share";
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

function Raced({ board, left, name }) {
  const { me, total, streak } = board;
  const wpm = speedOf(me.letters);
  const poster = dailyPoster({ name, board, wpm });
  return (
    <Panel className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,48%)] lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(13rem,1fr)_auto]">
      <div className="@container flex min-w-0 flex-col items-start">
        <p className="text-[clamp(5rem,52cqw,11rem)] font-medium leading-[0.85] tracking-[-0.045em] text-primary tabular-nums">{Math.round(wpm)}</p>
        <p className="mt-4 text-2xl font-medium tracking-tight text-balance">words a minute, number {me.place} of {total}</p>
        <p className="mt-1 text-foreground/75 tabular-nums">{streak > 1 ? `${streak} days in a row. ` : ""}Next race in {left}</p>
        <div className="mt-6 grid w-full gap-3 sm:mt-auto sm:max-w-80 sm:pt-6">
          <CopyButton what="image" main k="C" icon={<Image01Icon size={18} />} run={() => sharePoster(poster)} />
          <CopyButton what="the link" k="L" icon={<Link01Icon size={18} />} run={() => shareDaily({ ...board, wpm, place: me.place })} />
        </div>
      </div>
      {/* as tall as the panel, unless that leaves no room for the words next to it */}
      <Poster about={poster} className="w-full max-sm:max-w-72 lg:w-[min(calc((max(100svh,38rem)-13rem)*2/3),calc(100cqw-17.5rem))] lg:self-center" />
    </Panel>
  );
}

function ToRace({ board, left }) {
  const { started, total, streak } = board;
  const thumbs = useDevice() === "thumbs";
  if (started) {
    return (
      <Panel className="flex flex-col justify-end gap-3 lg:flex-1">
        <p className="max-w-[20ch] text-3xl font-medium leading-tight tracking-tight text-balance lg:text-5xl">You started today&rsquo;s race and did not finish it</p>
        <p className="text-foreground/75 tabular-nums">The next one is in {left}</p>
      </Panel>
    );
  }
  return (
    <Panel className="flex flex-col items-start justify-end gap-4 lg:flex-1">
      <p className="max-w-[18ch] text-4xl font-medium leading-[1.05] tracking-tight text-balance lg:text-6xl">Same words for everyone, and you get one try</p>
      <p className="text-foreground/75 tabular-nums">{total ? `${people(total)} raced it so far.` : "Nobody has raced it yet."}{streak > 1 ? ` You are on ${streak} days in a row.` : ""} {left} left{thumbs ? ", on phones" : ""}.</p>
      <Link className="race-btn mt-2" to="/race/daily">Race today&rsquo;s words <Key k="Enter" /></Link>
    </Panel>
  );
}

function Today({ board, onOver }) {
  const { data: me } = useMe();
  const left = useTimeLeft(board.endsAt, onOver);
  return (
    <Columns className="lg:max-[88rem]:grid-cols-[minmax(0,1fr)_20rem]">
      <Column className="@container">{board.me ? <Raced board={board} left={left} name={me?.username ?? "You"} /> : <ToRace board={board} left={left} />}</Column>
      <Panel list title="Today so far" className="flex flex-col">
        {board.top.length
          ? <Scroll><RankList me={me?.username} unit="wpm" rows={board.top.map(({ username, letters, accuracy }) => ({ name: username, value: Math.round(speedOf(letters)), note: `${Math.round(accuracy)}% right` }))} /></Scroll>
          : <p className="px-3 pb-3 text-foreground/75">Nobody yet. The first place is open.</p>}
      </Panel>
    </Columns>
  );
}

export default function DailyPage() {
  const { data: board, isError, refetch } = useDaily();
  return (
    <Page title="Daily race">
      {board ? <Today board={board} onOver={refetch} /> : null}
      {isError && !board ? <PageNote action={<Button onClick={() => refetch()}>Try again <Key k="T" /></Button>}>We could not load today&rsquo;s race.</PageNote> : null}
    </Page>
  );
}
