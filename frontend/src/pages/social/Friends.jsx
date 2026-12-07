import { useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { StableLabel } from "@/components/ui/stable-label";
import { useNavigate } from "react-router-dom";
import { m } from "framer-motion";
import { enterAt } from "@/lib/ease";
import { useFriends } from "@/hooks/useFriends";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";
import { Input } from "@/components/ui/input";
import { TextSkeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/ui/user-avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { formatCount } from "@/lib/utils";
import { Delete02Icon, UserMultipleIcon } from "hugeicons-react";

function RailPanel({ title, count, children }) {
  return (
    <section className="rounded-md border border-border bg-card">
      <h2 className="flex items-center justify-between border-b border-border px-4 py-3 font-sans text-sm font-semibold">
        {title}
        {count !== undefined ? <span className="font-mono text-xs font-normal text-muted-foreground tabular-nums">{count}</span> : null}
      </h2>
      <div className="p-4">{children}</div>
    </section>
  );
}

function AddFriendCard({
  inputRef,
  feedback,
  username,
  setUsername,
  debouncedSendFriendRequest,
  submitting,
  searchingUsers,
  searchResults,
  sendFriendRequest,
}) {
  return (
    <RailPanel title="Add friend">
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row xl:flex-col">
            <Input
              ref={inputRef}
              aria-label="Search username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  debouncedSendFriendRequest();
                }
              }}
              placeholder="Search username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="send"
              maxLength={24}
            />
            <Button onClick={debouncedSendFriendRequest} disabled={submitting || !username.trim()}>
              <StableLabel active={submitting ? 1 : 0} labels={["Send request", "Sending..."]} />
            </Button>
          </div>
          {feedback ? <p className="text-xs text-muted-foreground">{feedback}</p> : null}

          {username.trim().length >= 2 ? (
            <div className="divide-y divide-border rounded-sm border border-border">
              {searchingUsers ? (
                <p className="px-3 py-2.5 text-sm text-muted-foreground">Searching users...</p>
              ) : searchResults.length === 0 ? (
                <p className="px-3 py-2.5 text-sm text-muted-foreground">No matching users found.</p>
              ) : (
                searchResults.map((user) => {
                  const actionIndex = user.isFriend
                    ? 3
                    : user.hasOutgoingRequest
                      ? 1
                      : user.hasIncomingRequest
                        ? 2
                        : 0;

                  const actionDisabled =
                    submitting || user.isFriend || user.hasOutgoingRequest || user.hasIncomingRequest;

                  return (
                    <div
                      key={user.id}
                      className="flex items-center justify-between gap-3 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 font-semibold">
                          <UserAvatar username={user.username} size="sm" />
                          <span className="min-w-0 wrap-anywhere">{user.username}</span>
                        </p>
                        <p className="text-xs text-muted-foreground">Rating: {user.rating}</p>
                      </div>
                      <Button
                        size="sm"
                        className="shrink-0"
                        variant={actionDisabled ? "outline" : "default"}
                        disabled={actionDisabled}
                        onClick={() => sendFriendRequest(user.username)}
                      >
                        <StableLabel active={actionIndex} labels={["Add", "Pending", "Respond", "Friends"]} />
                      </Button>
                    </div>
                  );
                })
              )}
            </div>
          ) : null}
        </div>
    </RailPanel>
  );
}

function PresenceDot({ online }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className={`size-1.5 rounded-full ${online ? "bg-success" : "bg-muted-foreground/40"}`} />
      {online ? "Online" : "Offline"}
    </span>
  );
}

function PersonRow({ name, meta, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2.5 first:pt-0 last:pb-0">
      <div className="flex min-w-0 items-center gap-2.5">
        <UserAvatar username={name} size="sm" />
        <div className="min-w-0">
          <p className="text-sm font-medium wrap-anywhere">{name}</p>
          <p className="text-xs text-muted-foreground">{meta}</p>
        </div>
      </div>
      {children ? <div className="flex shrink-0 gap-2">{children}</div> : null}
    </div>
  );
}

function RoomInvitesCard({ roomInvites, respondToRoomInvite }) {
  if (roomInvites.length === 0) return null;
  return (
    <RailPanel title="Room invites" count={roomInvites.length}>
      <div className="divide-y divide-border">
        {roomInvites.map((invite) => (
          <PersonRow
            key={invite.id}
            name={invite.inviterUsername}
            meta={<>Room <span className="font-semibold tracking-wider text-foreground">{invite.roomCode}</span> · <PresenceDot online={invite.inviterOnline} /></>}
          >
            <Button size="sm" onClick={() => respondToRoomInvite(invite.id, "accept")}>Join</Button>
            <Button size="sm" variant="outline" onClick={() => respondToRoomInvite(invite.id, "reject")}>Dismiss</Button>
          </PersonRow>
        ))}
      </div>
    </RailPanel>
  );
}

// While loading, each list holds its empty-state line (the common case) so the
// page doesn't swap from a differently sized skeleton.
function ListLoading({ className = "", wrapsOnPhone = false }) {
  return (
    <p className={`text-sm ${className}`}>
      <TextSkeleton className="w-40" />
      {wrapsOnPhone ? (
        <span className="sm:hidden">
          <br />
          <TextSkeleton className="w-28" />
        </span>
      ) : null}
    </p>
  );
}

function RequestsCard({ loading, incomingRequests, outgoingRequests, respondToRequest }) {
  const count = loading ? <TextSkeleton className="w-3" /> : incomingRequests.length + outgoingRequests.length;
  return (
    <RailPanel title="Requests" count={count}>
      <div className="space-y-4">
        <div>
          <p className="mb-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Incoming</p>
          {loading ? (
            <ListLoading />
          ) : incomingRequests.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing waiting on you.</p>
          ) : (
            <div className="divide-y divide-border">
              {incomingRequests.map((request) => (
                <PersonRow
                  key={request.id}
                  name={request.senderUsername}
                  meta={<>{request.senderRating} · <PresenceDot online={request.senderOnline} /></>}
                >
                  <Button size="sm" onClick={() => respondToRequest(request.id, "accept")}>Accept</Button>
                  <Button size="sm" variant="outline" onClick={() => respondToRequest(request.id, "reject")}>Decline</Button>
                </PersonRow>
              ))}
            </div>
          )}
        </div>
        <div className="border-t border-border pt-4">
          <p className="mb-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Sent</p>
          {loading ? (
            <ListLoading />
          ) : outgoingRequests.length === 0 ? (
            <p className="text-sm text-muted-foreground">No pending requests.</p>
          ) : (
            <div className="divide-y divide-border">
              {outgoingRequests.map((request) => (
                <PersonRow
                  key={request.id}
                  name={request.receiverUsername}
                  meta={<>Waiting · {request.receiverRating} · <PresenceDot online={request.receiverOnline} /></>}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </RailPanel>
  );
}

function FriendsList({ loading, friends, removeFriend, onFindFriends }) {
  const onlineCount = friends.filter((friend) => friend.online).length;
  return (
    <section className="flex min-w-0 flex-col rounded-md border border-border bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="font-sans text-sm font-semibold">
          Your friends{" "}
          <span className="font-mono text-xs font-normal text-muted-foreground tabular-nums">
            {loading ? <TextSkeleton className="w-3" /> : friends.length}
          </span>
        </h2>
        <p className="text-xs text-muted-foreground tabular-nums">
          {loading ? (
            <TextSkeleton className="w-14" />
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className={`size-1.5 rounded-full ${onlineCount > 0 ? "bg-success" : "bg-muted-foreground/40"}`} />
              {formatCount(onlineCount)} online
            </span>
          )}
        </p>
      </div>

      {loading ? (
        <ListLoading className="px-4 py-10 text-center" wrapsOnPhone />
      ) : friends.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <span className="flex size-10 items-center justify-center rounded-md border border-border bg-background text-muted-foreground">
            <UserMultipleIcon size={18} />
          </span>
          <div>
            <p className="font-sans font-semibold">No friends yet</p>
            <p className="mt-1 max-w-xs text-sm text-pretty text-muted-foreground">
              Add someone by username and you can invite them straight into a room.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={onFindFriends}>Find someone</Button>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {friends.map((friend) => (
            <li key={friend.id} className="group flex items-center gap-3 px-4 py-3">
              <UserAvatar username={friend.username} />
              <div className="min-w-0 flex-1">
                <p className="font-medium wrap-anywhere">{friend.username}</p>
                <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground tabular-nums">
                  <span>{friend.rating} rating</span>
                  <span>{formatCount(friend.gamesPlayed)} games</span>
                  <PresenceDot online={friend.online} />
                </p>
              </div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Remove ${friend.username}`}
                    className="shrink-0 text-muted-foreground transition-opacity hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0"
                  >
                    <Delete02Icon className="h-4 w-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remove friend?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will remove {friend.username} from your friends list.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      onClick={() => removeFriend(friend.id)}
                    >
                      Remove
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Friends() {
  const { state: { currentUser } } = useAuth();
  const navigate = useNavigate();
  const searchInputRef = useRef(null);

  const {
    loading,
    friends,
    incomingRequests,
    outgoingRequests,
    roomInvites,
    username,
    setUsername,
    searchResults,
    searchingUsers,
    feedback,
    submitting,
    debouncedSendFriendRequest,
    sendFriendRequest,
    respondToRoomInvite,
    respondToRequest,
    removeFriend,
  } = useFriends(currentUser, {
    onAcceptInvite: (roomCode) => {
      navigate("/create-room", {
        state: {
          joinRoomCode: roomCode,
          fromInvite: true,
        },
      });
    },
  });

  return (
    <div className="flex min-h-full flex-col gap-4">
      <PageHeader
        eyebrow="Friends"
        title="Friends"
        description="Add people by username, answer requests, and pull friends into private rooms."
      />
      <m.div {...enterAt(1)} className="grid min-h-0 flex-1 items-start gap-3 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-3 xl:order-last">
          <AddFriendCard
            inputRef={searchInputRef}
            feedback={feedback}
            username={username}
            setUsername={setUsername}
            debouncedSendFriendRequest={debouncedSendFriendRequest}
            submitting={submitting}
            searchingUsers={searchingUsers}
            searchResults={searchResults}
            sendFriendRequest={sendFriendRequest}
          />
          <RoomInvitesCard roomInvites={roomInvites} respondToRoomInvite={respondToRoomInvite} />
          <RequestsCard
            loading={loading}
            incomingRequests={incomingRequests}
            outgoingRequests={outgoingRequests}
            respondToRequest={respondToRequest}
          />
        </div>
        <FriendsList
          loading={loading}
          friends={friends}
          removeFriend={removeFriend}
          onFindFriends={() => searchInputRef.current?.focus()}
        />
      </m.div>
    </div>
  );
}
