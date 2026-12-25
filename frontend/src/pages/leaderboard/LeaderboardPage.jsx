import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Page, PageNote } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { RankList } from "@/components/ui/rank-list";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useDevice } from "@/hooks/useDevice";
import { useMe } from "@/hooks/useMe";
import { leaderboardQuery } from "@/lib/queries";

const DEVICES = [{ value: "keys", label: "Keyboard" }, { value: "thumbs", label: "Phone" }];

function Where({ me, players }) {
  if (!me) return null;
  if (players.some(({ username }) => username === me.username)) return null;
  return (
    <p className="mt-4 px-1 text-foreground/75">
      {me.races ? <>Your rating is <b className="font-medium text-foreground">{me.rating}</b>. The last one here has {players.at(-1).rating}.</> : "Win a race against a person to get on it."}
    </p>
  );
}

export default function Leaderboard() {
  const mine = useDevice();
  const [device, setDevice] = useState(mine);
  const { data: me } = useMe();
  const { data: players, isError, refetch } = useQuery({ ...leaderboardQuery(device), placeholderData: keepPreviousData });

  return (
    <Page title="Leaderboard" side={<SegmentedControl aria-label="Raced on" value={device} onChange={setDevice} options={DEVICES} className="w-56" />}>
      {isError && !players ? <PageNote action={<Button onClick={() => refetch()}>Try again</Button>}>We could not load the leaderboard.</PageNote> : null}
      {players?.length === 0 ? <PageNote>{device === "keys" ? "Nobody has raced on a keyboard yet." : "Nobody has raced on a phone yet."} The first one to win a race is number one.</PageNote> : null}
      {players?.length ? (
        <>
          <RankList me={me?.username} rows={players.map(({ username, rating, bestWpm }) => ({ name: username, value: rating, note: bestWpm ? `${Math.round(bestWpm)} wpm at best` : null }))} />
          {device === mine ? <Where me={me} players={players} /> : null}
        </>
      ) : null}
    </Page>
  );
}
