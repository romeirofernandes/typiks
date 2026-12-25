import { useState } from "react";
import { Link01Icon } from "hugeicons-react";
import { Column, Columns, Page, Panel } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Key } from "@/components/ui/key";
import { PersonRow } from "@/components/ui/person-row";
import { Scroll } from "@/components/ui/scroll";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useFriendActions, useFriends } from "@/hooks/useFriends";
import { shareRoom } from "@/lib/share";
import { RaceOrder } from "@/race/RaceOrder";
import { TEAMS } from "@/race/teams";
import { ROOM_SIZE, SECONDS } from "@shared/race.js";
import { whyNot } from "./why-not";
import "@/race/race.css";

const LENGTHS = SECONDS.map((value) => ({ value, label: `${value} s` }));
const SIDES = [{ value: 0, label: "None" }, ...[2, 3, 4].map((value) => ({ value, label: String(value) }))];

function Member({ member, room, children }) {
  let note = null;
  if (member.away) note = "Away";
  else if (member.id === room.hostId) note = "Host";
  return <PersonRow name={member.id === room.me ? `${member.username} (you)` : member.username} avatar={member.username} note={note} faded={member.away}>{children}</PersonRow>;
}

function People({ room, link }) {
  const { members, settings, me } = room;
  if (!settings.teams) {
    return <Panel list title={`${members.length} of ${ROOM_SIZE} here`}><ul className="grid sm:grid-cols-2">{members.map((member) => <Member key={member.id} member={member} room={room} />)}</ul></Panel>;
  }
  const mine = members.find(({ id }) => id === me)?.team;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {TEAMS.slice(0, settings.teams).map(({ name, color }, team) => {
        const people = members.filter((member) => member.team === team);
        return (
          <section key={name} className="flex min-h-36 flex-col rounded-3xl bg-card/95 p-2">
            <header className="flex h-12 items-center gap-2 px-3">
              <span className="size-3 rounded-full" style={{ background: color }} />
              <h3 className="mr-auto font-medium">{name}</h3>
              {team !== mine && room.phase === "open" ? <Button size="sm" variant="ghost" onClick={() => link.joinTeam(team)}>Join <Key k={String(6 + team)} /></Button> : null}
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
    <Panel list title="Friends online" className="flex min-h-0 flex-col">
      <Scroll><ul>
        {free.map(({ id, username }) => (
          <PersonRow key={id} name={username} online>
            {asked.includes(id) ? <span className="px-2 text-muted-foreground">Asked</span> : <Button size="sm" disabled={actions.pending === id} onClick={() => actions.invite(id, room.code, () => setAsked([...asked, id]))}>Ask to join <Key k="A" /></Button>}
          </PersonRow>
        ))}
      </ul></Scroll>
    </Panel>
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
    <Page
      title={<>Room <span className="tracking-[0.08em] text-primary">{code}</span></>}
      side={(
        <div className="flex flex-wrap gap-3">
          <CopyButton what="the link" main={!host || Boolean(problem)} k="L" icon={<Link01Icon size={18} />} run={() => shareRoom(code)} />
          <Button variant="quiet" onClick={onLeave}>Leave <Key k="Escape" /></Button>
        </div>
      )}
    >
      <Columns>
        <Column>
          <Scroll className="flex-initial">
            <div className="grid gap-4">
              <People room={room} link={link} />
              {result && !racing ? <Panel title="Last race" className="race-last"><RaceOrder result={result} me={me} /></Panel> : null}
            </div>
          </Scroll>
          <div className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-5 gap-y-3">
            {host ? <button type="button" className="race-btn" disabled={Boolean(problem) || racing || !online} onClick={() => link.start()}>Start the race <Key k="Enter" /></button> : null}
            <p role="status" className="text-foreground/80">{status}</p>
          </div>
        </Column>
        <Column>
          <Panel title="The race" className="shrink-0" about={host ? null : `${settings.seconds} seconds, ${settings.teams ? `${settings.teams} teams` : "everyone for themselves"}`}>
            {host ? (
              <div className="grid grid-cols-1 gap-2">
                <p>How long</p>
                <SegmentedControl k="S" aria-label="How long" value={settings.seconds} onChange={(seconds) => link.setSettings({ ...settings, seconds })} options={LENGTHS} disabled={racing || !online} />
                <p className="mt-2">Teams</p>
                <SegmentedControl k="T" aria-label="Teams" value={settings.teams} onChange={(teams) => link.setSettings({ ...settings, teams })} options={SIDES} disabled={racing || !online} />
              </div>
            ) : null}
            {settings.teams ? <p className="mt-3 text-foreground/75">A team scores what its people type on average.</p> : null}
          </Panel>
          <AskFriends room={room} asked={asked} />
        </Column>
      </Columns>
    </Page>
  );
}
