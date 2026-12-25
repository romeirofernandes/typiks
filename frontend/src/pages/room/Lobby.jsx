import { useState } from "react";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { PersonRow } from "@/components/ui/person-row";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useFriendActions, useFriends } from "@/hooks/useFriends";
import { shareRoom } from "@/lib/share";
import { RaceOrder } from "@/race/RaceOrder";
import { TEAMS } from "@/race/teams";
import { ROOM_SIZE, SECONDS } from "@shared/race.js";
import { whyNot } from "./why-not";
import "@/race/race.css";

const LENGTHS = SECONDS.map((value) => ({ value, label: `${value} s` }));
const SIDES = [{ value: 0, label: "No teams" }, ...[2, 3, 4].map((value) => ({ value, label: `${value} teams` }))];

function Member({ member, room, children }) {
  let note = null;
  if (member.away) note = "Away";
  else if (member.id === room.hostId) note = "Host";
  return <PersonRow name={member.id === room.me ? `${member.username} (you)` : member.username} avatar={member.username} note={note} faded={member.away}>{children}</PersonRow>;
}

function People({ room, link }) {
  const { members, settings, me } = room;
  if (!settings.teams) {
    return <ul className="rounded-3xl bg-card/95 p-2">{members.map((member) => <Member key={member.id} member={member} room={room} />)}</ul>;
  }
  const mine = members.find(({ id }) => id === me)?.team;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {TEAMS.slice(0, settings.teams).map(({ name, color }, team) => {
        const people = members.filter((member) => member.team === team);
        return (
          <section key={name} className="flex min-h-36 flex-col rounded-3xl bg-card/95 p-2">
            <header className="flex h-11 items-center gap-2 px-3">
              <span className="size-3 rounded-full" style={{ background: color }} />
              <h3 className="mr-auto font-medium">{name}</h3>
              {team !== mine && room.phase === "open" ? <Button size="sm" variant="ghost" onClick={() => link.joinTeam(team)}>Join</Button> : null}
            </header>
            <ul>{people.map((member) => <Member key={member.id} member={member} room={room} />)}</ul>
          </section>
        );
      })}
    </div>
  );
}

function AskFriends({ room, asked: already }) {
  const { data: friends } = useFriends();
  const actions = useFriendActions();
  const [asked, setAsked] = useState(already ? [already] : []);
  const free = friends?.filter(({ id, online }) => online && !room.members.some((member) => member.id === id));
  if (!free?.length) return null;
  return (
    <section className="mb-8">
      <h2 className="mb-3 px-1 text-lg font-medium">Friends online</h2>
      <ul className="rounded-3xl bg-card/95 p-2">
        {free.map(({ id, username }) => (
          <PersonRow key={id} name={username} online>
            {asked.includes(id) ? <span className="px-2 text-muted-foreground">Asked</span> : <Button size="sm" disabled={actions.pending === id} onClick={() => actions.invite(id, room.code, () => setAsked([...asked, id]))}>Ask to join</Button>}
          </PersonRow>
        ))}
      </ul>
    </section>
  );
}

/** The room between races: who is here, what you will race, and the button. */
export function Lobby({ room, link, online, result, asked, onLeave }) {
  const { code, members, settings, me, hostId, phase } = room;
  const host = me === hostId;
  const problem = whyNot(room);
  const hostName = members.find(({ id }) => id === hostId)?.username;
  const racing = phase === "countdown";
  let status = `Waiting for ${hostName} to start`;
  if (racing) status = "They are racing. You are in the next one.";
  else if (host) status = problem;
  if (!online) status = "Reconnecting";

  return (
    <Page title="Your room" side={<Button variant="ghost" onClick={onLeave}>Leave</Button>}>
      <section className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-card/95 p-6">
        <div>
          <p className="text-foreground/75">Room code</p>
          <p className="text-4xl font-medium tracking-[0.12em]">{code}</p>
        </div>
        <button type="button" className="race-btn" data-quiet={host && !problem ? true : undefined} onClick={() => shareRoom(code)}>Send the link</button>
      </section>

      <section className="mb-8">
        <h2 className="mb-3 px-1 text-lg font-medium">The race</h2>
        {host ? (
          <div className="grid gap-3">
            <SegmentedControl aria-label="How long" value={settings.seconds} onChange={(seconds) => link.setSettings({ ...settings, seconds })} options={LENGTHS} disabled={racing || !online} />
            <SegmentedControl aria-label="Teams" value={settings.teams} onChange={(teams) => link.setSettings({ ...settings, teams })} options={SIDES} disabled={racing || !online} />
          </div>
        ) : <p className="px-1 text-foreground/80">{settings.seconds} seconds, {settings.teams ? `${settings.teams} teams` : "everyone for themselves"}</p>}
        {settings.teams ? <p className="mt-3 px-1 text-foreground/75">A team scores what its people type on average.</p> : null}
      </section>

      <section className="mb-8">
        <h2 className="mb-3 px-1 text-lg font-medium">{members.length} of {ROOM_SIZE} here</h2>
        <People room={room} link={link} />
      </section>

      <div className="mb-10 flex flex-wrap items-center gap-x-5 gap-y-3">
        {host ? <button type="button" className="race-btn" disabled={Boolean(problem) || racing || !online} onClick={() => link.start()}>Start the race</button> : null}
        <p role="status" className="text-foreground/80">{status}</p>
      </div>

      <AskFriends room={room} asked={asked} />
      {result && !racing ? (
        <section className="race-last">
          <h2 className="px-1 text-lg font-medium">Last race</h2>
          <RaceOrder result={result} me={me} />
        </section>
      ) : null}
    </Page>
  );
}
