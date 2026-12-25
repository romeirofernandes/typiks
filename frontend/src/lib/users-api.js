import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { meKeys } from "@/lib/query-keys";

/** Makes the player that goes with a sign-in, or finds it again. Without a `username` they get a made-up one. */
export const makePlayer = (user, username) => apiFetch(user, { path: "/api/users", method: "POST", body: { username } }).then(({ data }) => data.user);

export function useProvisionUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ user, username }) => makePlayer(user, username),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: meKeys.all }),
  });
}
