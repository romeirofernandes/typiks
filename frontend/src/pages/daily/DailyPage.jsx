import { useEffect, useState } from "react";
import { Image01Icon, Link01Icon } from "hugeicons-react";
import { Link } from "react-router-dom";
import { Column, Columns, Page, PageNote, Panel } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Key } from "@/components/ui/key";
import { Poster } from "@/components/ui/poster";
import { RankChip } from "@/components/ui/rank-chip";
import { RankList } from "@/components/ui/rank-list";
import { Scroll } from "@/components/ui/scroll";
import { useDaily } from "@/hooks/useDaily";
import { useDevice } from "@/hooks/useDevice";
import { useMe } from "@/hooks/useMe";
import { isBanned, reminderOf } from "@/lib/standing";
import { dailyPoster, emptyPoster, shareDaily, sharePoster } from "@/lib/share";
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

/** Your side of the page: what there is to say, what to press, and the poster. The same before and after the race. */
function Card({ poster, say, children }) {
  return (
    <Panel className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,48%)] lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(13rem,1fr)_auto]">
      <div className="@container flex min-w-0 flex-col items-start">
        {say}
        <div className="mt-6 grid w-full gap-3 sm:mt-auto sm:max-w-80 sm:pt-6">{children}</div>
      </div>
      {/* as tall as the panel, unless that leaves no room for the words next to it */}
      <Poster about={poster} className="w-full max-sm:max-w-72 lg:w-[min(calc((max(100svh,38rem)-13rem)*2/3),calc(100cqw-17.5rem))] lg:self-center" />
    </Panel>
  );
}

function Raced({ board, left, name }) {
  const { me, total, streak } = board;
  const wpm = speedOf(me.letters);
  const poster = dailyPoster({ name, board, wpm });
  return (
    <Card
      poster={poster}
      say={(
        <>
          <p className="text-[clamp(5rem,52cqw,11rem)] font-medium leading-[0.85] tracking-[-0.045em] text-primary tabular-nums">{Math.round(wpm)}</p>
          <p className="mt-4 text-2xl font-medium tracking-tight text-balance">words a minute, number {me.place} of {total}</p>
          <p className="mt-1 text-foreground/75 tabular-nums">{streak > 1 ? `${streak} days in a row. ` : ""}Next race in {left}</p>
        </>
      )}
    >
      <CopyButton what="image" main k="C" icon={<Image01Icon size={18} />} run={() => sharePoster(poster)} />
      <CopyButton what="the link" k="L" icon={<Link01Icon size={18} />} run={() => shareDaily({ ...board, wpm, place: me.place })} />
    </Card>
  );
}

function ToRace({ board, left, name }) {
  const { started, total, streak, standing } = board;
  const thumbs = useDevice() === "thumbs";
  const title = started ? "You started today\u2019s race and did not finish it" : "Same words for everyone, one try";
  const now = total ? `${people(total)} raced it so far` : "Nobody has raced it yet";
  return (
    <Card
      poster={emptyPoster({ name, board })}
      say={(
        <>
          <p className="text-[clamp(2rem,15cqw,3.75rem)] font-medium leading-[1.05] tracking-tight text-balance">{title}</p>
          <p className="mt-4 text-pretty text-foreground/75 tabular-nums">{now}{thumbs ? ", on phones" : ""}.{streak > 1 ? ` You are on ${streak} days in a row.` : ""}</p>
          <p className="text-foreground/75 tabular-nums">{started ? `The next one is in ${left}` : `${left} left`}</p>
          {reminderOf(standing) ? <p className="mt-4 text-pretty">{reminderOf(standing)}</p> : null}
        </>
      )}
    >
      {started || isBanned(standing) ? null : <Link className="race-btn" to="/race/daily">Race today <Key k="Enter" /></Link>}
    </Card>
  );
}

const PLACES = 3;

/** The places nobody has taken yet, so an empty board still looks like one. */
function OpenPlaces({ from }) {
  return (
    <ol>
      {Array.from({ length: PLACES + 1 - from }, (_, i) => (
        <li key={i} className="grid min-h-14 grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-4 px-3 text-foreground/70">
          <RankChip rank={from + i} className="w-10 opacity-60" />
          <span className="flex items-center gap-3"><span aria-hidden="true" className="size-8 rounded-full border-2 border-dashed border-foreground/25" />{from + i === 1 ? "First place is open" : "Open"}</span>
        </li>
      ))}
    </ol>
  );
}

function Today({ board, onOver }) {
  const { data: me } = useMe();
  const left = useTimeLeft(board.endsAt, onOver);
  const Mine = board.me ? Raced : ToRace;
  return (
    <Columns className="lg:max-[88rem]:grid-cols-[minmax(0,1fr)_20rem]">
      <Column className="@container"><Mine board={board} left={left} name={me?.username ?? "You"} /></Column>
      <Panel list title="Today so far" className="flex flex-col">
        <Scroll>
          <RankList me={me?.username} unit="wpm" rows={board.top.map(({ username, letters, accuracy }) => ({ name: username, value: Math.round(speedOf(letters)), note: `${Math.round(accuracy)}% right` }))} />
          {board.top.length < PLACES ? <OpenPlaces from={board.top.length + 1} /> : null}
        </Scroll>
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
