import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "@/components/motion/animated-toast-stack/toast-store";
import { useAuth } from "@/hooks/useAuth";
import { useDevice } from "@/hooks/useDevice";
import { apiFetch } from "@/lib/api-client";
import { openRoom } from "@/lib/links";
import { useOnline } from "@/lib/presence";
import { keep, lastTime } from "@/lib/session";
import { meKeys } from "@/lib/query-keys";

// a poke over the presence socket says when something changed; asking again is only for when that was down
const refetchInterval = 5 * 60_000;

/** Your friends: [{ id, username, online }], whoever is here first. `online` is live. */
export function useFriends() {
  const { state: { currentUser } } = useAuth();
  const online = useOnline();
  const query = useQuery({
    queryKey: meKeys.friends(currentUser?.uid),
    queryFn: () => apiFetch(currentUser, "/api/friends").then(({ data }) => keep(`friends:${currentUser.uid}`, data.friends)),
    placeholderData: () => lastTime(`friends:${currentUser?.uid}`),
    enabled: Boolean(currentUser),
    refetchInterval,
  });
  const friends = useMemo(
    () => query.data
      ?.map((friend) => ({ ...friend, online: online.has(friend.id) }))
      .sort((a, b) => b.online - a.online || a.username.localeCompare(b.username)),
    [query.data, online],
  );
  return { ...query, data: friends };
}

/** What is waiting for an answer: { incoming, outgoing } friend requests and { invites } to rooms. */
export function useWaiting() {
  const { state: { currentUser } } = useAuth();
  return useQuery({
    queryKey: meKeys.waiting(currentUser?.uid),
    queryFn: () => apiFetch(currentUser, "/api/friends/waiting").then(({ data }) => data),
    enabled: Boolean(currentUser),
    refetchInterval,
  });
}

/** Everything you can do about friends. A failure is said out loud; success shows by itself. */
export function useFriendActions() {
  const { state: { currentUser } } = useAuth();
  const queryClient = useQueryClient();
  const { mutate, isPending, variables } = useMutation({
    mutationFn: ({ path, method, body }) => apiFetch(currentUser, { path: `/api/friends/${path}`, method, body }),
    onError: (error) => toast.error(error.status ? error.message : "No connection. Try again."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: meKeys.social() }),
  });
  return {
    pending: isPending ? variables.key : null,
    add: (username, onSuccess) => mutate({ key: username, path: "requests", method: "POST", body: { username } }, { onSuccess }),
    answer: (id, accept) => mutate({ key: id, path: `requests/${id}`, method: "PATCH", body: { accept } }),
    answerInvite: (id, accept, onSuccess) => mutate({ key: id, path: `invites/${id}`, method: "PATCH", body: { accept } }, { onSuccess }),
    remove: (id) => mutate({ key: id, path: id, method: "DELETE" }),
    invite: (friendId, code, onSuccess) => mutate({ key: friendId, path: "invites", method: "POST", body: { friendId, code } }, { onSuccess }),
  };
}

/** Opens a room, asks one friend into it and takes you there. */
export function useRaceFriend() {
  const { state: { currentUser } } = useAuth();
  const device = useDevice();
  const navigate = useNavigate();
  const { invite } = useFriendActions();
  const { mutate, isPending } = useMutation({
    mutationFn: async (friendId) => {
      const code = await openRoom(currentUser, device);
      if (!code) return;
      invite(friendId, code);
      navigate(`/room/${code}`, { state: { asked: friendId } });
    },
  });
  return { ask: mutate, asking: isPending };
}
