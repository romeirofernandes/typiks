import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { openWebSocket } from "@/lib/websocket";
import { sanitizeRoomCode } from "./room-utils";

// Owns the room websocket: connect, send, leave, and teardown on unmount
export function useRoomSocket({
  currentUser,
  handleRoomMessage,
  userInfoRef,
  typingSyncRef,
  timerRef,
}) {
  const wsRef = useRef(null);
  const isMountedRef = useRef(true);
  const manualDisconnectRef = useRef(false);
  const [wsStatus, setWsStatus] = useState("idle");

  const cleanupSocket = useCallback(() => {
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // no-op
      }
      wsRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    const typingSync = typingSyncRef.current;
    return () => {
      isMountedRef.current = false;
      manualDisconnectRef.current = true;
      if (typingSync.timeoutId) {
        window.clearTimeout(typingSync.timeoutId);
        typingSync.timeoutId = null;
      }
      cleanupSocket();
      // timerRef holds the round interval id, not a DOM node; we want whatever is live at unmount
      if (timerRef.current) {
        // eslint-disable-next-line react-hooks/exhaustive-deps
        clearInterval(timerRef.current);
      }
    };
  }, [cleanupSocket, typingSyncRef, timerRef]);

  const connectToRoom = useCallback(
    async (targetCode, initialSettings) => {
      if (!currentUser) return;

      const cleanCode = sanitizeRoomCode(targetCode);
      if (cleanCode.length !== 6) {
        toast.error("Room code must be 6 characters.");
        return;
      }

      const idToken = await currentUser.getIdToken();
      if (!isMountedRef.current) return;

      manualDisconnectRef.current = true;
      cleanupSocket();
      manualDisconnectRef.current = false;
      setWsStatus("connecting");

      // react-doctor-disable-next-line effect-needs-cleanup -- socket stored in wsRef, closed by cleanupSocket() on unmount; isMountedRef guard prevents creation after unmount
      const ws = openWebSocket(`/ws/room/${cleanCode}`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (wsRef.current !== ws) return;
        setWsStatus("connected");
        ws.send(
          JSON.stringify({
            type: "ROOM_JOIN",
            idToken,
            roomCode: cleanCode,
            settings: initialSettings,
            userInfo: userInfoRef.current,
          })
        );
      };

      ws.onmessage = async (event) => {
        if (wsRef.current !== ws) return;

        try {
          let message = JSON.parse(event.data);
          // Dev-only `?data=worst` lobby/results fixtures; stripped from prod builds.
          if (import.meta.env.DEV) {
            const { applyRoomMessageFixture } = await import("@/lib/dev/data-fixtures");
            if (wsRef.current !== ws) return;
            message = applyRoomMessageFixture(message);
          }
          handleRoomMessage(message);
        } catch {
          toast.error("Received malformed room message.");
        }
      };

      ws.onclose = () => {
        if (wsRef.current !== ws) {
          return;
        }

        wsRef.current = null;

        if (!manualDisconnectRef.current) {
          setWsStatus("disconnected");
          toast.error("Disconnected from room.");
        }
      };

      ws.onerror = () => {
        if (wsRef.current !== ws) return;
        toast.error("Could not connect to room server.");
      };
    },
    [cleanupSocket, currentUser, handleRoomMessage, userInfoRef]
  );

  const sendSocketMessage = (payload) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      toast.error("Room connection is not open.");
      return;
    }

    wsRef.current.send(JSON.stringify(payload));
  };

  const sendSocketMessageSilently = useCallback((payload) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return false;
    }

    wsRef.current.send(JSON.stringify(payload));
    return true;
  }, []);

  // Tells the server we're leaving, closes the socket and resets status
  const disconnectFromRoom = () => {
    manualDisconnectRef.current = true;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "ROOM_LEAVE" }));
    }
    cleanupSocket();
    setWsStatus("idle");
  };

  return {
    wsStatus,
    connectToRoom,
    sendSocketMessage,
    sendSocketMessageSilently,
    disconnectFromRoom,
  };
}
