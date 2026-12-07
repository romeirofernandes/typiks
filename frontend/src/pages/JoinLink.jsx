import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { signInAnonymously } from "firebase/auth";
import { auth } from "@/firebase";
import { useAuth } from "@/hooks/useAuth";
import { useProvisionUser } from "@/lib/users-api";
import { fetchRoomStatus, sanitizeRoomCode } from "@/lib/links";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { PlayCircleIcon } from "hugeicons-react";
import { StableLabel } from "@/components/ui/stable-label";
import AuthPageLayout from "@/components/layout/auth-page-layout";

const STATUS_LOADING = "loading";
const STATUS_READY = "ready";
const STATUS_UNAVAILABLE = "unavailable";
const STATUS_ERROR = "error";

export default function JoinLink() {
  const navigate = useNavigate();
  const { code: rawCode = "" } = useParams();
  const {
    state: { currentUser },
  } = useAuth();
  const provisionUser = useProvisionUser();

  const roomCode = sanitizeRoomCode(rawCode);
  const isValidCode = roomCode.length === 6;

  const [fetchedStatus, setStatus] = useState(STATUS_LOADING);
  const status = isValidCode ? fetchedStatus : STATUS_UNAVAILABLE;
  const [joining, setJoining] = useState(false);
  const [guestError, setGuestError] = useState("");

  const checkRoom = useCallback(async () => {
    setStatus(STATUS_LOADING);

    try {
      const payload = await fetchRoomStatus(roomCode);
      const available = Boolean(payload?.exists) && !payload?.full;
      setStatus(available ? STATUS_READY : STATUS_UNAVAILABLE);
    } catch {
      setStatus(STATUS_ERROR);
    }
  }, [roomCode]);

  useEffect(() => {
    if (isValidCode) checkRoom();
  }, [checkRoom, isValidCode]);

  const joinAsGuest = async () => {
    setJoining(true);
    setGuestError("");

    try {
      const userCredential = await signInAnonymously(auth);
      await provisionUser.mutateAsync({ user: userCredential.user });
      navigate("/create-room", {
        state: { joinRoomCode: roomCode, fromInvite: true },
      });
    } catch (loginError) {
      console.error("Guest join error:", loginError);
      if (loginError?.code === "auth/operation-not-allowed") {
        setGuestError(
          "Guest login is not enabled. Ask the site owner to enable Anonymous sign-in, or sign in with an account."
        );
      } else {
        setGuestError(
          loginError?.message ||
            "Could not start a guest session. Please try again or sign in."
        );
      }
    } finally {
      setJoining(false);
    }
  };

  // Authenticated visitor with a live room: go straight in.
  if (currentUser && status === STATUS_READY) {
    return (
      <Navigate
        to="/create-room"
        replace
        state={{ joinRoomCode: roomCode, fromInvite: true }}
      />
    );
  }

  return (
    <AuthPageLayout backTo="/">
          <div className="w-full">
            {status === STATUS_LOADING && isValidCode && (
              <RoomDetailCard code={roomCode} loading title="Joining room">
                <div className="flex justify-center py-4">
                  <Spinner className="size-5 text-brand" />
                </div>
              </RoomDetailCard>
            )}

            {status === STATUS_UNAVAILABLE && (
              <RoomDetailCard code={roomCode} title="Room no longer available">
                <div className="space-y-6">
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {isValidCode
                      ? "This room doesn’t exist or is full. It may have ended when the last player left."
                      : "This invite link is invalid."}
                  </p>
                  <Button className="w-full" onClick={() => navigate("/")}>
                    Create your own room
                  </Button>
                </div>
              </RoomDetailCard>
            )}

            {status === STATUS_ERROR && (
              <RoomDetailCard code={roomCode} title="Couldn’t check this room">
                <div className="space-y-6">
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Something went wrong reaching the room. Check your connection
                    and try again.
                  </p>
                  <Button className="w-full" onClick={checkRoom}>
                    Try again
                  </Button>
                </div>
              </RoomDetailCard>
            )}

            {status === STATUS_READY && !currentUser && (
              <RoomDetailCard code={roomCode} title="Join this room">
                <div className="flex flex-col gap-3">
                  <Button
                    className="w-full"
                    onClick={joinAsGuest}
                    disabled={joining}
                  >
                    <StableLabel
                      active={joining ? 1 : 0}
                      labels={[
                        <><PlayCircleIcon size={18} /> Join as guest</>,
                        <><Spinner className="size-4" /> Joining room...</>,
                      ]}
                    />
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() =>
                      navigate("/signin", { state: { from: `/join/${roomCode}` } })
                    }
                    disabled={joining}
                  >
                    Sign in to join
                  </Button>
                  {guestError ? (
                    <p className="mt-1 text-xs text-destructive">{guestError}</p>
                  ) : null}
                </div>
              </RoomDetailCard>
            )}

          </div>
    </AuthPageLayout>
  );
}

function RoomDetailCard({ code, title, loading = false, children }) {
  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      {code ? (
        <div className="border-b border-border px-6 py-5 text-center">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Room code</p>
          <p className="mt-1 font-mono text-3xl font-semibold tracking-[0.3em] wrap-anywhere">{code}</p>
        </div>
      ) : null}
      <div className="p-6 text-center">
        <h1 className="font-sans text-xl font-semibold">{title}</h1>
        <div className="mt-4">{children}</div>
        {loading ? (
          <p className="mt-3 text-xs text-muted-foreground">Room is live, getting you in…</p>
        ) : null}
      </div>
    </div>
  );
}
