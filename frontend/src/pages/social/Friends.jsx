import { useAuth } from "@/hooks/useAuth";
import { StableLabel } from "@/components/ui/stable-label";
import { useNavigate } from "react-router-dom";
import { m, useReducedMotion } from "framer-motion";
import { useFriends } from "@/hooks/useFriends";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Delete02Icon, UserIcon, StarIcon, GameController01Icon } from "hugeicons-react";

function FriendsHeader({ reduceMotion }) {
  return (
    <m.div
      initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: 0.06 }}
      className="border-b border-border/70 pb-5"
    >
      <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">Friends</p>
      <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">Friends & Requests</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Add friends by username and manage incoming requests.
      </p>
    </m.div>
  );
}

function AddFriendCard({
  reduceMotion,
  username,
  setUsername,
  debouncedSendFriendRequest,
  submitting,
  searchingUsers,
  searchResults,
  sendFriendRequest,
}) {
  return (
    <m.div
      initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.12 }}
    >
      <Card>
        <CardHeader>
          <CardTitle>Add Friend</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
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
              <StableLabel active={submitting ? 1 : 0} labels={["Send Request", "Sending..."]} />
            </Button>
          </div>

          {username.trim().length >= 2 ? (
            <div className="space-y-2 rounded-md border border-border/70 bg-card/30 p-3">
              {searchingUsers ? (
                <p className="text-sm text-muted-foreground">Searching users...</p>
              ) : searchResults.length === 0 ? (
                <p className="text-sm text-muted-foreground">No matching users found.</p>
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
                      className="flex items-center justify-between gap-3 rounded-md border border-border/70 bg-card/40 px-3 py-2"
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
        </CardContent>
      </Card>
    </m.div>
  );
}

function NotificationsCard({
  reduceMotion,
  feedback,
  incomingRequests,
  roomInvites,
  respondToRequest,
  respondToRoomInvite,
}) {
  return (
    <m.div
      initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.18 }}
    >
      {feedback ? (
        <p className="rounded-md border border-border/70 bg-card/40 px-3 py-2 text-sm text-muted-foreground">
          {feedback}
        </p>
      ) : null}

      {(incomingRequests.length > 0 || roomInvites.length > 0) ? (
        <Card>
          <CardHeader>
            <CardTitle>Notifications</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {incomingRequests.map((request) => (
              <div
                key={`notif-fr-${request.id}`}
                className="flex flex-col gap-3 rounded-md border border-border/70 bg-card/30 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="flex items-start gap-2 font-semibold">
                    <UserAvatar username={request.senderUsername} size="sm" />
                    <span className="min-w-0 wrap-anywhere">{request.senderUsername} sent you a friend request</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Rating: {request.senderRating} • {request.senderOnline ? "Online" : "Offline"}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button size="sm" onClick={() => respondToRequest(request.id, "accept")}>Accept</Button>
                  <Button size="sm" variant="outline" onClick={() => respondToRequest(request.id, "reject")}>Decline</Button>
                </div>
              </div>
            ))}

            {roomInvites.map((invite) => (
              <div
                key={`notif-ri-${invite.id}`}
                className="flex flex-col gap-3 rounded-md border border-border/70 bg-card/30 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="flex items-start gap-2 font-semibold">
                    <UserAvatar username={invite.inviterUsername} size="sm" />
                    <span className="min-w-0 wrap-anywhere">{invite.inviterUsername} invited you to room {invite.roomCode}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {invite.inviterOnline ? "Inviter online" : "Inviter offline"}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button size="sm" onClick={() => respondToRoomInvite(invite.id, "accept")}>Join</Button>
                  <Button size="sm" variant="outline" onClick={() => respondToRoomInvite(invite.id, "reject")}>Dismiss</Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </m.div>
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

function RequestsGrid({ reduceMotion, loading, incomingRequests, outgoingRequests, respondToRequest }) {
  return (
    <m.div
      initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.24 }}
      className="grid gap-4 lg:grid-cols-2"
    >
      <Card>
        <CardHeader>
          <CardTitle>Incoming Requests ({loading ? <TextSkeleton className="w-3" /> : incomingRequests.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <ListLoading />
          ) : incomingRequests.length === 0 ? (
            <p className="text-sm text-muted-foreground">No incoming requests.</p>
          ) : (
            incomingRequests.map((request) => (
              <div
                key={request.id}
                className="flex flex-col gap-2 rounded-md border border-border/70 bg-card/30 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <p className="flex min-w-0 items-center gap-2 font-semibold">
                    <UserAvatar username={request.senderUsername} size="sm" />
                    <span className="min-w-0 wrap-anywhere">{request.senderUsername}</span>
                  </p>
                  <p className="whitespace-nowrap text-xs text-muted-foreground">
                    Rating: {request.senderRating} • {request.senderOnline ? "Online" : "Offline"}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => respondToRequest(request.id, "accept")}>
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => respondToRequest(request.id, "reject")}
                  >
                    Decline
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Outgoing Requests ({loading ? <TextSkeleton className="w-3" /> : outgoingRequests.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <ListLoading />
          ) : outgoingRequests.length === 0 ? (
            <p className="text-sm text-muted-foreground">No pending outgoing requests.</p>
          ) : (
            outgoingRequests.map((request) => (
              <div
                key={request.id}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md border border-border/70 bg-card/30 p-3"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-semibold">
                    <UserAvatar username={request.receiverUsername} size="sm" />
                    <span className="min-w-0 wrap-anywhere">{request.receiverUsername}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">Waiting for response</p>
                </div>
                <p className="whitespace-nowrap text-xs text-muted-foreground">
                  Rating: {request.receiverRating} • {request.receiverOnline ? "Online" : "Offline"}
                </p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </m.div>
  );
}

function FriendsList({ reduceMotion, loading, friends, removeFriend }) {
  return (
    <m.div
      initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.3 }}
    >
      <Card className="flex-1">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 font-sans text-lg">
            <UserIcon className="h-5 w-5" />
            Friends
            <span className="ml-1 font-mono text-sm text-muted-foreground">
              ({loading ? <TextSkeleton className="w-3" /> : friends.length})
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <ListLoading className="py-8 text-center" wrapsOnPhone />
          ) : friends.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No friends yet. Add friends using their username above.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {friends.map((friend) => (
                <div
                  key={friend.id}
                  className="group flex flex-col gap-3 rounded-lg border border-border/50 bg-card p-4 transition-colors hover:border-border"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <UserAvatar username={friend.username} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold wrap-anywhere">{friend.username}</p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <StarIcon className="h-3 w-3" />
                            {friend.rating}
                          </span>
                          <span className="flex items-center gap-1">
                            <GameController01Icon className="h-3 w-3" />
                            {formatCount(friend.gamesPlayed)}
                          </span>
                          <span className={friend.online ? "text-primary" : "text-muted-foreground"}>
                            {friend.online ? "Online" : "Offline"}
                          </span>
                        </div>
                      </div>
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Remove ${friend.username}`}
                          className="h-8 w-8 shrink-0 p-0 text-muted-foreground transition-opacity hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0"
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
                            className="bg-destructive text-white hover:bg-destructive/90"
                            onClick={() => removeFriend(friend.id)}
                          >
                            Remove
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </m.div>
  );
}

export default function Friends() {
  const { state: { currentUser } } = useAuth();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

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
    <m.div
      initial={{ opacity: 0, y: reduceMotion ? 0 : -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="flex h-full flex-col gap-5"
    >
      <FriendsHeader reduceMotion={reduceMotion} />
      <AddFriendCard
        reduceMotion={reduceMotion}
        username={username}
        setUsername={setUsername}
        debouncedSendFriendRequest={debouncedSendFriendRequest}
        submitting={submitting}
        searchingUsers={searchingUsers}
        searchResults={searchResults}
        sendFriendRequest={sendFriendRequest}
      />
      <NotificationsCard
        reduceMotion={reduceMotion}
        feedback={feedback}
        incomingRequests={incomingRequests}
        roomInvites={roomInvites}
        respondToRequest={respondToRequest}
        respondToRoomInvite={respondToRoomInvite}
      />
      <RequestsGrid
        reduceMotion={reduceMotion}
        loading={loading}
        incomingRequests={incomingRequests}
        outgoingRequests={outgoingRequests}
        respondToRequest={respondToRequest}
      />
      <FriendsList reduceMotion={reduceMotion} loading={loading} friends={friends} removeFriend={removeFriend} />
    </m.div>
  );
}
