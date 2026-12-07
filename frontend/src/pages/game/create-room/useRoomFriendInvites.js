import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api-client";
import { meKeys } from "@/lib/query-keys";
import {
  subscribeToPresence,
  subscribeToPresenceSnapshots,
  subscribeToPresenceUpdates,
} from "@/hooks/usePresenceSocket";

// Friends list for the invite card, live presence while in the lobby, and sending invites
export function useRoomFriendInvites({ currentUser, roomCode, isInRoom, isLeader, isLobbyState }) {
  const queryClient = useQueryClient();
  const [invitingFriendIds, setInvitingFriendIds] = useState([]);
  const [pendingInviteFriendIds, setPendingInviteFriendIds] = useState([]);

  const friendsForInviteQuery = useQuery({
    queryKey: meKeys.friends(),
    queryFn: () =>
      apiFetch(currentUser, "/api/users/me/friends").then(
        ({ data }) => (Array.isArray(data?.friends) ? data.friends : [])
      ),
    enabled: Boolean(currentUser),
    staleTime: 30 * 1000,
    refetchInterval: 8000,
    refetchOnWindowFocus: true,
  });

  const friendsForInvite = useMemo(
    () => friendsForInviteQuery.data ?? [],
    [friendsForInviteQuery.data]
  );

  // react-doctor-disable-next-line query-mutation-missing-invalidation -- invite is delivered to the invitee; badge/notifications own the sync for recipients, sender has no cached invite query
  const sendInviteMutation = useMutation({
    mutationFn: ({ roomCode: code, inviteeId }) =>
      apiFetch(currentUser, "/api/users/me/room-invites", {
        method: "POST",
        body: { roomCode: code, inviteeId },
      }).then(({ data }) => data),
  });

  const sendFriendInvite = async (friendId) => {
    if (!currentUser || !roomCode || !friendId) return;

    try {
      setInvitingFriendIds((prev) => [...prev, friendId]);

      await sendInviteMutation.mutateAsync({ roomCode, inviteeId: friendId });

      setPendingInviteFriendIds((prev) =>
        Array.from(new Set([...prev, friendId]))
      );
    } catch (error) {
      toast.error(error.message || "Failed to send invite");
    } finally {
      setInvitingFriendIds((prev) => prev.filter((id) => id !== friendId));
    }
  };

  useEffect(() => {
    if (!isInRoom || !isLeader || !isLobbyState) return;
    queryClient.refetchQueries({ queryKey: meKeys.friends() });
  }, [queryClient, isInRoom, isLeader, isLobbyState]);

  useEffect(() => {
    if (!isInRoom || !isLobbyState || friendsForInvite.length === 0) return;

    const userIds = friendsForInvite.flatMap((friend) => (friend.id ? [friend.id] : []));
    if (userIds.length > 0) {
      subscribeToPresence(userIds);
    }

    const handlePresenceUpdate = (userId, online) => {
      if (!userId) return;

      queryClient.setQueryData(meKeys.friends(), (old = []) =>
        old.map((friend) => (friend.id === userId ? { ...friend, online } : friend))
      );
    };

    const handlePresenceSnapshot = (onlineMap) => {
      if (!onlineMap || typeof onlineMap !== "object") return;

      queryClient.setQueryData(meKeys.friends(), (old = []) =>
        old.map((friend) =>
          friend.id in onlineMap
            ? { ...friend, online: Boolean(onlineMap[friend.id]) }
            : friend
        )
      );
    };

    const unsubscribeUpdate = subscribeToPresenceUpdates(handlePresenceUpdate);
    const unsubscribeSnapshot = subscribeToPresenceSnapshots(handlePresenceSnapshot);

    return () => {
      unsubscribeUpdate();
      unsubscribeSnapshot();
    };
  }, [friendsForInvite, isInRoom, isLobbyState, queryClient]);

  useEffect(() => {
    if (!isInRoom || !isLobbyState) return;

    const refreshFriends = () => {
      queryClient.refetchQueries({ queryKey: meKeys.friends() });
    };

    const timerId = window.setInterval(refreshFriends, 8000);
    window.addEventListener("focus", refreshFriends);
    document.addEventListener("visibilitychange", refreshFriends);

    return () => {
      window.clearInterval(timerId);
      window.removeEventListener("focus", refreshFriends);
      document.removeEventListener("visibilitychange", refreshFriends);
    };
  }, [queryClient, isInRoom, isLobbyState]);

  const invitingFriendIdSet = useMemo(() => new Set(invitingFriendIds), [invitingFriendIds]);
  const pendingInviteFriendIdSet = useMemo(
    () => new Set(pendingInviteFriendIds),
    [pendingInviteFriendIds]
  );

  return {
    friendsForInvite,
    invitingFriendIdSet,
    pendingInviteFriendIdSet,
    sendFriendInvite,
  };
}
