import { Suspense, useEffect } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { toast } from "@/components/motion/animated-toast-stack/toast-store";
import { Key } from "@/components/ui/key";
import { useFriendActions, useWaiting } from "@/hooks/useFriends";
import { useMe } from "@/hooks/useMe";
import { useWarmUp } from "@/hooks/useWarmUp";
import { presence } from "@/lib/presence";
import { Shell } from "./shell";

const INVITE_MS = 20_000;

/** Someone wants to race you. Not said during a race; then it waits on the friends page. */
function useInvites() {
  const { answerInvite } = useFriendActions();
  const navigate = useNavigate();
  useEffect(() => presence.on("poke", ({ kind, id, username, code }) => {
    if (kind !== "invite") return;
    toast(`${username} wants to race you`, {
      id: `invite-${code}`,
      duration: INVITE_MS,
      action: { label: <>Join <Key k="0" /></>, onClick: () => answerInvite(id, true, () => navigate(`/room/${code}`)) },
    });
  }), [answerInvite, navigate]);
}

/** The shell with your name and what is waiting for you in it. */
export default function AppShell() {
  const { data: me } = useMe();
  const { data: waiting } = useWaiting();
  useInvites();
  useWarmUp();
  return (
    <Shell username={me?.username ?? "You"} waiting={waiting ? waiting.incoming.length + waiting.invites.length : 0}>
      <Suspense fallback={null}><Outlet /></Suspense>
    </Shell>
  );
}
