import { useDeferredValue, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Delete02Icon } from "hugeicons-react";
import { Link, useNavigate } from "react-router-dom";
import { Page, PageNote } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/motion/input";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Key } from "@/components/ui/key";
import { Scroll } from "@/components/ui/scroll";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useAuth } from "@/hooks/useAuth";
import { useDevice } from "@/hooks/useDevice";
import { useFriendActions, useFriends, useRaceFriend, useWaiting } from "@/hooks/useFriends";
import { apiFetch } from "@/lib/api-client";
import { cleanRoomCode, openRoom } from "@/lib/links";
import { peopleKeys, roomKeys } from "@/lib/query-keys";
import { lastRoom } from "@/lib/session";
import { cn } from "@/lib/utils";
import "@/race/button.css";
import "./friends.css";

/** The room you just left, for as long as it is still there. */
function Rejoin({ device }) {
  const [last] = useState(lastRoom);
  const mine = last?.device === device;
  const { data: room } = useQuery({
    queryKey: roomKeys.status(last?.code),
    queryFn: () => apiFetch(`/api/rooms/${last.code}/status`).then(({ data }) => data),
    enabled: mine,
    staleTime: 0,
    refetchInterval: 20_000,
  });
  if (!mine || !room?.exists || room.full) return null;
  return <Link className="race-btn max-sm:w-full" data-wanted to={`/room/${last.code}`}>Rejoin room {last.code} <Key k="B" /></Link>;
}

function RoomDoor() {
  const { state: { currentUser } } = useAuth();
  const device = useDevice();
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);
  const [code, setCode] = useState("");
  const open = async () => {
    setOpening(true);
    const opened = await openRoom(currentUser, device);
    setOpening(false);
    if (opened) navigate(`/room/${opened}`);
  };
  const enter = (event) => {
    event.preventDefault();
    if (code.length === 6) navigate(`/room/${code}`);
  };
  return (
    <div className="flex flex-wrap items-center gap-3 max-sm:w-full">
      <Rejoin device={device} />
      <form onSubmit={enter} data-hot className="flex items-center gap-2 max-sm:flex-1">
        <Input aria-label="Room code" placeholder="Room code" value={code} onChange={(value) => setCode(cleanRoomCode(value))} rightIcon={<span className="pr-3"><Key k="I" /></span>} autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} className="min-w-0 flex-1 sm:w-44" />
        {code.length === 6 ? <Button type="submit" variant="quiet">Join <Key k="Enter" /></Button> : null}
      </form>
      <button type="button" className="race-btn" disabled={opening} onClick={open}>Open a room <Key k="O" /></button>
    </div>
  );
}

/** One person: a big face, and what you can do about them. A row on a phone. */
function Person({ name, note, online, wanted, faded, children }) {
  return (
    <li
      data-row
      tabIndex={-1}
      className={cn(
        "group relative flex min-w-0 items-center gap-3 rounded-3xl bg-card/95 p-3 outline-none focus:bg-[color-mix(in_oklab,var(--foreground)_10%,var(--card))] sm:flex-col sm:items-start sm:gap-4 sm:p-5",
        wanted && "bg-[color-mix(in_oklab,var(--primary)_20%,var(--card))]",
      )}
    >
      <span className={cn("relative shrink-0", faded && "opacity-60")}>
        <UserAvatar username={name} className="size-12 sm:size-20" />
        {online ? <span aria-hidden="true" className="absolute bottom-0 right-0 size-3.5 rounded-full bg-success ring-3 ring-card sm:bottom-1 sm:right-1" /> : null}
      </span>
      <span className="w-full min-w-0 flex-1 leading-snug">
        <span className="block truncate text-lg font-medium">{name}</span>
        <span className="block truncate text-foreground/75 max-sm:text-sm">{note}</span>
      </span>
      {children ? <span className="flex shrink-0 items-center gap-1 sm:w-full sm:gap-2">{children}</span> : null}
    </li>
  );
}

const People = ({ children, ...props }) => <ul {...props} className="grid gap-2 sm:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] sm:gap-4">{children}</ul>;

function Everyone({ friends, waiting, actions }) {
  const navigate = useNavigate();
  const { ask, asking } = useRaceFriend();
  const { invites = [], incoming = [], outgoing = [] } = waiting ?? {};
  return (
    <People>
      {invites.map(({ id, username, code }) => (
        <Person key={id} wanted name={username} note="Wants to race you">
          <Button size="sm" disabled={actions.pending === id} onClick={() => actions.answerInvite(id, true, () => navigate(`/room/${code}`))}>Join <Key k="J" /></Button>
          <Button size="sm" variant="ghost" disabled={actions.pending === id} onClick={() => actions.answerInvite(id, false)}>Not now <Key k="N" /></Button>
        </Person>
      ))}
      {incoming.map(({ id, username }) => (
        <Person key={id} wanted name={username} note="Wants to be friends">
          <Button size="sm" disabled={actions.pending === id} onClick={() => actions.answer(id, true)}>Accept <Key k="Y" /></Button>
          <Button size="sm" variant="ghost" disabled={actions.pending === id} onClick={() => actions.answer(id, false)}>Decline <Key k="N" /></Button>
        </Person>
      ))}
      {friends.filter((friend) => !invites.some(({ username }) => username === friend.username)).map(({ id, username, online }) => (
        <Person key={id} name={username} online={online} faded={!online} note={online ? "Online" : "Not here now"}>
          {online ? <Button size="sm" disabled={asking} onClick={() => ask(id)}>Race <Key k="R" /></Button> : null}
          <ConfirmButton
            size="sm"
            variant="ghost"
            aria-label={`Remove ${username}`}
            className="w-10 px-0 text-foreground/60 hover:text-destructive pointer-coarse:w-11 sm:absolute sm:right-3 sm:top-3 sm:pointer-fine:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100"
            title={`Remove ${username}?`}
            about="You will not see each other on this page any more. You can always add them again."
            confirm="Remove"
            cancel="Keep"
            onConfirm={() => actions.remove(id)}
          >
            <Delete02Icon size={20} /><Key k="X" hidden />
          </ConfirmButton>
        </Person>
      ))}
      {outgoing.map(({ id, username }) => <Person key={id} faded name={username} note="Asked, no answer yet" />)}
    </People>
  );
}

const RELATIONS = { friend: "Already friends", asked: "Asked, no answer yet", asking: "Wants to be friends" };

function Found({ found, isError, add, pending }) {
  if (isError) return <p role="status" className="text-lg text-foreground/80">We could not search just now.</p>;
  if (found?.length === 0) return <p role="status" className="text-lg text-foreground/80">Nobody by that name.</p>;
  return (
    <People aria-live="polite">
      {found?.map(({ id, username, relation }) => (
        <Person key={id} name={username} note={relation ? RELATIONS[relation] : "On typiks"}>
          {relation ? null : <Button size="sm" disabled={pending === username} onClick={() => add(username)}>Add <Key k="A" /></Button>}
        </Person>
      ))}
    </People>
  );
}

export default function FriendsPage() {
  const { state: { currentUser } } = useAuth();
  const { data: friends, isError: failed, refetch } = useFriends();
  const { data: waiting } = useWaiting();
  const actions = useFriendActions();
  const [name, setName] = useState("");
  const wanted = useDeferredValue(name.trim().toLowerCase());
  const searching = wanted.length >= 2;
  const { data: found, isError } = useQuery({
    queryKey: peopleKeys.search(currentUser.uid, wanted),
    queryFn: async ({ signal }) => {
      // wait for the next letter; the query is dropped when there is one
      await new Promise((resolve) => setTimeout(resolve, 250));
      signal.throwIfAborted();
      return (await apiFetch(currentUser, `/api/friends/search?name=${encodeURIComponent(wanted)}`, { signal })).data.people;
    },
    enabled: searching,
  });
  const add = (username) => actions.add(username, () => setName(""));
  const addExact = (event) => {
    event.preventDefault();
    const exact = found?.find(({ username, relation }) => !relation && username.toLowerCase() === wanted);
    if (exact) add(exact.username);
  };
  const alone = friends?.length === 0 && waiting && !waiting.incoming.length && !waiting.invites.length && !waiting.outgoing.length;
  const here = friends?.filter(({ online }) => online).length;

  return (
    <Page title="Friends" side={<RoomDoor />}>
      <div className={cn("friends flex min-h-0 flex-1 flex-col", alone && "max-lg:pt-[12svh] lg:pt-[18svh]")} data-alone={alone || undefined}>
        <form onSubmit={addExact} data-hot className="find shrink-0">
          <input aria-label="Find by username" placeholder="Type a friend’s name" value={name} onChange={(event) => setName(event.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} maxLength={24} enterKeyHint="search" />
          <Key k="/" />
        </form>
        <p className="mb-5 mt-3 shrink-0 text-pretty text-foreground/80 lg:mb-6 lg:text-lg">
          {friends?.length ? `${here} of ${friends.length} online` : "Add them by their name here. No account? Open a room and send them the link."}
        </p>
        {searching || friends || waiting ? (
          <Scroll>{searching ? <Found found={found} isError={isError} add={add} pending={actions.pending} /> : <Everyone friends={friends ?? []} waiting={waiting} actions={actions} />}</Scroll>
        ) : null}
        {failed && !friends && !searching ? <PageNote action={<Button onClick={() => refetch()}>Try again <Key k="T" /></Button>}>We could not load your friends.</PageNote> : null}
      </div>
    </Page>
  );
}
