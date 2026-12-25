import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Page, PageNote, Panel } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Key } from "@/components/ui/key";
import { RankList } from "@/components/ui/rank-list";
import { Scroll } from "@/components/ui/scroll";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useDevice } from "@/hooks/useDevice";
import { useMe } from "@/hooks/useMe";
import { leaderboardQuery } from "@/lib/queries";
import { lastTime } from "@/lib/session";
import { tierOf } from "@/lib/tiers";
import { cn } from "@/lib/utils";

const DEVICES = [{ value: "keys", label: "Keyboard" }, { value: "thumbs", label: "Phone" }];
const best = (wpm) => (wpm ? `${Math.round(wpm)} wpm` : "–");

// in reading order; `order-*` puts the winner in the middle. The top of a side block leans toward the middle one.
const STEPS = [
  { place: 1, at: "order-2 z-1", height: "h-[58%]", top: "[clip-path:polygon(9%_0,91%_0,100%_100%,0_100%)] bg-[color-mix(in_oklab,var(--primary)_60%,white)]", front: "bg-primary text-primary-foreground" },
  { place: 2, at: "order-1", height: "h-[42%]", top: "[clip-path:polygon(14%_0,100%_0,100%_100%,0_100%)] bg-[color-mix(in_oklab,var(--card)_72%,white)]", front: "rounded-bl-3xl bg-[color-mix(in_oklab,var(--card)_88%,white)]" },
  { place: 3, at: "order-3", height: "h-[33%]", top: "[clip-path:polygon(0_0,86%_0,100%_100%,0_100%)] bg-[color-mix(in_oklab,var(--card)_78%,white)]", front: "rounded-br-3xl bg-[color-mix(in_oklab,var(--card)_94%,white)]" },
];

/** The first three on a podium: beside the list, or alone in the middle when there is no list yet. */
function Podium({ players, me, wide }) {
  return (
    <ol className={cn("grid h-84 grid-cols-3 lg:h-auto lg:min-h-0", wide && "mx-auto w-full max-w-3xl lg:flex-1")}>
      {STEPS.map(({ place, at, height, top, front }) => {
        const player = players[place - 1];
        return (
          <li key={place} aria-current={(player && player.username === me) || undefined} className={cn("group relative flex min-h-0 min-w-0 flex-col justify-end text-center", at)}>
            {player ? (
              <div className="flex flex-col items-center px-0.5 pb-3">
                <UserAvatar username={player.username} className="size-12 lg:size-18" />
                <p className="mt-2 w-full truncate font-medium group-aria-[current]:text-primary min-[88rem]:text-lg">{player.username}</p>
                <p className={cn("text-2xl font-medium leading-tight tracking-tight tabular-nums", place === 1 && "lg:text-4xl")}>{player.rating}</p>
              </div>
            ) : <p className="px-1.5 pb-3 text-foreground/75">Nobody yet</p>}
            <div className={cn("flex shrink-0 flex-col", height)}>
              <div aria-hidden="true" className={cn("h-3 shrink-0 lg:h-4", top)} />
              <div className={cn("flex min-h-0 flex-1 flex-col items-center overflow-hidden px-1.5 pt-2 lg:pt-4", front)}>
                <p className={cn("text-5xl font-medium leading-none tracking-tight", place === 1 ? "lg:text-8xl" : "lg:text-6xl")}>{place}</p>
                {player ? <p className="mt-2 text-sm leading-snug tabular-nums opacity-80 lg:text-base"><span className="block max-lg:hidden">{tierOf(player.rating).name}</span>{best(player.bestWpm)}</p> : null}
              </div>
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
  const { data: players, isError, refetch } = useQuery({ ...leaderboardQuery(device), placeholderData: (before) => lastTime(`board:${device}`) ?? before });
  const rest = players?.slice(3) ?? [];

  return (
    <Page title="Leaderboard" side={<SegmentedControl k="K" aria-label="Raced on" value={device} onChange={setDevice} options={DEVICES} className="w-full sm:w-72" />}>
      {isError && !players ? <PageNote action={<Button onClick={() => refetch()}>Try again <Key k="T" /></Button>}>We could not load the leaderboard.</PageNote> : null}
      {players ? (
        <div className={cn("flex flex-col gap-4 lg:gap-6 lg:min-h-0 lg:flex-1", rest.length && "lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] min-[88rem]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:grid-rows-[minmax(0,1fr)]")}>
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
