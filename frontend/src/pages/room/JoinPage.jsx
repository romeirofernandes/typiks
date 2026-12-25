import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, Navigate, useParams } from "react-router-dom";
import { Key } from "@/components/ui/key";
import { useAuth } from "@/hooks/useAuth";
import { useDevice } from "@/hooks/useDevice";
import { apiFetch } from "@/lib/api-client";
import { cleanRoomCode } from "@/lib/links";
import { firebase } from "@/lib/session";
import { roomKeys } from "@/lib/query-keys";
import { useProvisionUser } from "@/lib/users-api";
import { RaceMessage } from "@/pages/play/RaceMessage";

/** Where an invite link lands. With an account you go straight in; without one, one press makes a guest of you. */
export default function JoinPage() {
  const code = cleanRoomCode(useParams().code);
  const { state: { currentUser, loading } } = useAuth();
  const device = useDevice();
  const provision = useProvisionUser();
  const [joining, setJoining] = useState(false);
  const [failed, setFailed] = useState(false);
  const { data: room, isError, refetch } = useQuery({
    queryKey: roomKeys.status(code),
    queryFn: () => apiFetch(`/api/rooms/${code}/status`).then(({ data }) => data),
    enabled: code.length === 6 && !currentUser && !loading,
  });

  // the room itself says so when it is full or gone
  if (currentUser && !joining) return <Navigate to={`/room/${code}`} replace />;

  const joinAsGuest = async () => {
    setJoining(true);
    setFailed(false);
    try {
      const { auth, signInAnonymously } = await firebase();
      const { user } = await signInAnonymously(auth);
      await provision.mutateAsync({ user });
    } catch (error) {
      console.error("Joining as a guest failed:", error);
      setFailed(true);
    }
    setJoining(false);
  };

  const home = <Link className="race-btn" data-quiet to="/">Go to typiks <Key k="Escape" /></Link>;
  if (code.length !== 6 || room?.exists === false) return <RaceMessage title="This room is gone" line="Rooms close when nobody has been in them for ten minutes.">{home}</RaceMessage>;
  if (isError) return <RaceMessage title="We could not reach the room"><button type="button" className="race-btn" onClick={() => refetch()}>Try again <Key k="Enter" /></button></RaceMessage>;
  if (!room) return <RaceMessage waiting title="Finding the room" />;
  if (room.full) return <RaceMessage title="This room is full" line="Eight people is the most that fit.">{home}</RaceMessage>;
  if (room.device !== device) {
    const there = room.device === "thumbs" ? "phone" : "computer";
    return <RaceMessage title={`This room is on ${there}s`} line={`Phones only race phones. Open the link on a ${there} to join.`}>{home}</RaceMessage>;
  }
  return (
    <RaceMessage title={room.host ? `${room.host} wants to race you` : "Your friends want to race you"} line={failed ? "That did not work. Try again." : "No account needed."}>
      <button type="button" className="race-btn" disabled={joining} onClick={joinAsGuest}>{joining ? "Joining" : "Join the room"} <Key k="Enter" /></button>
      <Link className="race-btn" data-quiet to="/signin" state={{ from: `/room/${code}` }}>Sign in first <Key k="S" /></Link>
    </RaceMessage>
  );
}
