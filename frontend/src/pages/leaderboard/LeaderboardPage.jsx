import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Page, PageNote, Panel } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Key } from "@/components/ui/key";
import { RankChip } from "@/components/ui/rank-chip";
import { RankList } from "@/components/ui/rank-list";
import { Scroll } from "@/components/ui/scroll";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useDevice } from "@/hooks/useDevice";
import { useMe } from "@/hooks/useMe";
import { leaderboardQuery } from "@/lib/queries";
import { tierOf } from "@/lib/tiers";
import { cn } from "@/lib/utils";

const DEVICES = [{ value: "keys", label: "Keyboard" }, { value: "thumbs", label: "Phone" }];
const PLACES = [1, 2, 3];
const best = (wpm) => (wpm ? `${Math.round(wpm)} wpm` : "–");

/** The first three, big: beside the list, or across the page when there is no list yet. A place nobody has taken says so. */
function Podium({ players, me, wide }) {
  return (
    <ol className={cn("grid gap-4 sm:grid-cols-3", wide ? "lg:max-h-96 lg:flex-1" : "lg:min-h-0 lg:grid-cols-1 lg:grid-rows-[1.3fr_1fr_1fr]")}>
      {PLACES.map((place) => {
        const player = players[place - 1];
        if (!player) {
          return (
            <li key={place} className="flex items-center gap-4 rounded-3xl bg-card/60 p-5 text-foreground/75 sm:flex-col sm:items-start">
              <RankChip rank={place} className="w-10" />
              <p className="text-pretty sm:mt-auto">Nobody yet. Win a race and it is yours.</p>
            </li>
          );
        }
        const { username, rating, bestWpm, wins, races } = player;
        return (
          <li key={place} aria-current={username === me || undefined} className="flex min-w-0 items-center gap-4 rounded-3xl bg-card/95 p-5 aria-[current]:bg-[color-mix(in_oklab,var(--primary)_18%,var(--card))] sm:flex-col sm:items-stretch sm:justify-between sm:gap-2">
            <div className="flex items-center justify-between gap-3">
              <RankChip rank={place} className="w-10" />
              <UserAvatar username={username} className="size-12" />
            </div>
            <div className="flex min-w-0 flex-1 items-end justify-between gap-3 sm:flex-none">
              <div className="min-w-0">
                <p className="truncate text-lg font-medium lg:text-xl">{username}</p>
                <p className="truncate text-foreground/75 tabular-nums"><span className="max-lg:hidden">{tierOf(rating).name}, </span>{best(bestWpm)}<span className="hidden min-[110rem]:inline">, won {wins} of {races}</span></p>
              </div>
              <p className={cn("text-3xl font-medium leading-none tracking-tight tabular-nums lg:text-4xl", place === 1 && "text-primary xl:text-6xl")}>{rating}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Where({ me, players }) {
  if (!me || players.some(({ username }) => username === me.username)) return null;
  return (
    <p className="mt-4 shrink-0 text-foreground/75">
      {me.races ? <>Your rating is <b className="font-medium text-foreground">{me.rating}</b>. The last one here has {players.at(-1).rating}.</> : "Win a race against a person to get on it."}
    </p>
  );
}

export default function Leaderboard() {
  const mine = useDevice();
  const [device, setDevice] = useState(mine);
  const { data: me } = useMe();
  const { data: players, isError, refetch } = useQuery({ ...leaderboardQuery(device), placeholderData: keepPreviousData });
  const rest = players?.slice(3) ?? [];

  return (
    <Page title="Leaderboard" side={<SegmentedControl k="K" aria-label="Raced on" value={device} onChange={setDevice} options={DEVICES} className="w-full sm:w-72" />}>
      {isError && !players ? <PageNote action={<Button onClick={() => refetch()}>Try again <Key k="T" /></Button>}>We could not load the leaderboard.</PageNote> : null}
      {players ? (
        <div className={cn("flex flex-col gap-4 lg:min-h-0 lg:flex-1", rest.length && "lg:grid lg:grid-cols-[minmax(17rem,1fr)_minmax(0,2fr)] lg:grid-rows-[minmax(0,1fr)]")}>
          <Podium players={players} me={me?.username} wide={!rest.length} />
          {rest.length ? (
            <Panel list className="flex flex-col">
              <Scroll key={device}>
                <RankList
                  me={me?.username}
                  from={4}
                  columns={["Rank", "Won", "Best"]}
                  rows={rest.map(({ username, rating, bestWpm, wins, races }) => ({ name: username, value: rating, note: `${best(bestWpm)} at best`, cells: [tierOf(rating).name, `${wins} of ${races}`, best(bestWpm)] }))}
                />
              </Scroll>
            </Panel>
          ) : null}
        </div>
      ) : null}
      {players?.length && device === mine ? <Where me={me} players={players} /> : null}
    </Page>
  );
}
