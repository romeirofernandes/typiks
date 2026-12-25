import { useDeferredValue, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Delete02Icon } from "hugeicons-react";
import { useNavigate } from "react-router-dom";
import { Page, PageNote } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/motion/input";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { PersonRow } from "@/components/ui/person-row";
import { useAuth } from "@/hooks/useAuth";
import { useDevice } from "@/hooks/useDevice";
import { useFriendActions, useFriends, useRaceFriend, useWaiting } from "@/hooks/useFriends";
import { apiFetch } from "@/lib/api-client";
import { cleanRoomCode, openRoom } from "@/lib/links";
import { peopleKeys } from "@/lib/query-keys";
import "@/race/button.css";

function Section({ title, children }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 px-1 text-lg font-medium">{title}</h2>
      <ul className="rounded-3xl bg-card/95 p-2">{children}</ul>
    </section>
  );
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
    <section className="mb-8 rounded-3xl bg-card/95 p-6">
      <h2 className="text-lg font-medium">Race your friends</h2>
      <p className="mt-1 max-w-prose text-pretty text-foreground/75">Open a room and send them the link. Up to eight people, on your own or in teams.</p>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-4">
        <button type="button" className="race-btn" disabled={opening} onClick={open}>Open a room</button>
        <form onSubmit={enter} className="flex items-center gap-2">
          <Input aria-label="Room code" placeholder="Or type a code" value={code} onChange={(value) => setCode(cleanRoomCode(value))} autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} className="w-40" />
          <Button type="submit" variant="outline" disabled={code.length !== 6}>Join</Button>
        </form>
      </div>
    </section>
  );
}

function Waiting({ waiting, actions }) {
  const navigate = useNavigate();
  const { incoming, invites } = waiting;
  if (!incoming.length && !invites.length) return null;
  return (
    <Section title="Waiting for you">
      {invites.map(({ id, username, code }) => (
        <PersonRow key={id} name={username} note="wants to race you in a room">
          <Button size="sm" disabled={actions.pending === id} onClick={() => actions.answerInvite(id, true, () => navigate(`/room/${code}`))}>Join</Button>
          <Button size="sm" variant="ghost" disabled={actions.pending === id} onClick={() => actions.answerInvite(id, false)}>Not now</Button>
        </PersonRow>
      ))}
      {incoming.map(({ id, username }) => (
        <PersonRow key={id} name={username} note="wants to be friends">
          <Button size="sm" disabled={actions.pending === id} onClick={() => actions.answer(id, true)}>Accept</Button>
          <Button size="sm" variant="ghost" disabled={actions.pending === id} onClick={() => actions.answer(id, false)}>Decline</Button>
        </PersonRow>
      ))}
    </Section>
  );
}

function RemoveFriend({ friend, actions }) {
  return (
    <ConfirmButton
      size="icon"
      variant="ghost"
      aria-label={`Remove ${friend.username}`}
      className="text-muted-foreground hover:text-destructive"
      title={`Remove ${friend.username}?`}
      about="You will not see each other on this page any more. You can always add them again."
      confirm="Remove"
      cancel="Keep"
      onConfirm={() => actions.remove(friend.id)}
    >
      <Delete02Icon size={18} />
    </ConfirmButton>
  );
}

const RELATIONS = { friend: "Already friends", asked: "Asked", asking: "Asked you" };

function AddFriend({ actions }) {
  const { state: { currentUser } } = useAuth();
  const [name, setName] = useState("");
  const wanted = useDeferredValue(name.trim().toLowerCase());
  const { data: found, isError } = useQuery({
    queryKey: peopleKeys.search(currentUser.uid, wanted),
    queryFn: async ({ signal }) => {
      // wait for the next letter; the query is dropped when there is one
      await new Promise((resolve) => setTimeout(resolve, 250));
      signal.throwIfAborted();
      return (await apiFetch(currentUser, `/api/friends/search?name=${encodeURIComponent(wanted)}`, { signal })).data.people;
    },
    enabled: wanted.length >= 2,
  });
  return (
    <section className="mb-8">
      <h2 className="mb-3 px-1 text-lg font-medium">Add someone</h2>
      <Input aria-label="Find by username" placeholder="Their username" value={name} onChange={setName} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} maxLength={24} />
      {wanted.length >= 2 && (found || isError) ? (
        <ul className="mt-3 rounded-3xl bg-card/95 p-2" aria-live="polite">
          {isError ? <li className="px-3 py-3 text-foreground/75">We could not search just now.</li> : null}
          {found?.length === 0 ? <li className="px-3 py-3 text-foreground/75">Nobody by that name.</li> : null}
          {found?.map((user) => (
            <PersonRow key={user.id} name={user.username}>
              {user.relation ? <span className="px-2 text-muted-foreground">{RELATIONS[user.relation]}</span> : <Button size="sm" disabled={actions.pending === user.username} onClick={() => actions.add(user.username, () => setName(""))}>Add</Button>}
            </PersonRow>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export default function FriendsPage() {
  const { data: friends, isError, refetch } = useFriends();
  const { data: waiting } = useWaiting();
  const actions = useFriendActions();
  const { ask, asking } = useRaceFriend();
  return (
    <Page title="Friends">
      <RoomDoor />
      {waiting ? <Waiting waiting={waiting} actions={actions} /> : null}
      {friends?.length ? (
        <Section title={`${friends.filter(({ online }) => online).length} of ${friends.length} online`}>
          {friends.map((friend) => <PersonRow key={friend.id} name={friend.username} online={friend.online} note={friend.online ? "Online" : null}>{friend.online ? <Button size="sm" disabled={asking} onClick={() => ask(friend.id)}>Race</Button> : null}<RemoveFriend friend={friend} actions={actions} /></PersonRow>)}
        </Section>
      ) : null}
      {isError && !friends ? <div className="mb-8"><PageNote action={<Button onClick={() => refetch()}>Try again</Button>}>We could not load your friends.</PageNote></div> : null}
      <AddFriend actions={actions} />
      {waiting?.outgoing.length ? (
        <Section title="Asked, no answer yet">{waiting.outgoing.map(({ id, username }) => <PersonRow key={id} name={username} />)}</Section>
      ) : null}
    </Page>
  );
}
