import { openWebSocket } from "@/lib/websocket";

/** Long enough to meet someone, short enough that nobody sits there waiting. */
const PATIENCE_MS = 5000;
const GOODBYE_MS = 1500; // for the server to say whether we left the line before or after it found someone
const RETRY_MS = 400;

/** Nothing to try again: the server knows who you are and the answer is no. */
const FINAL = ["signed_out", "no_profile", "bad_device", "banned"];

/** One wait in the line. Resolves to a game id, null when it was time to go, or "lost" when the connection was. */
function waitInLine({ device, idToken, until, signal }) {
  return new Promise((resolve, reject) => {
    const socket = openWebSocket(`/ws?device=${device}`);
    let timer = 0;
    const end = (settle, value) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      socket.onopen = socket.onmessage = socket.onclose = null;
      socket.close();
      settle(value);
    };
    const abort = () => end(reject, signal.reason);
    const goodbye = () => {
      if (socket.readyState !== WebSocket.OPEN) return end(resolve, null);
      socket.send(JSON.stringify({ type: "LEAVE" }));
      timer = setTimeout(() => end(resolve, null), GOODBYE_MS);
      return undefined;
    };
    timer = setTimeout(goodbye, until - performance.now());
    signal.addEventListener("abort", abort);
    socket.onopen = () => socket.send(JSON.stringify({ type: "JOIN", idToken, device }));
    socket.onmessage = (event) => {
      const { type, gameId, error } = JSON.parse(event.data);
      if (type === "MATCH") end(resolve, gameId);
      else if (type === "LEFT") end(resolve, null);
      else if (type === "ERROR" && FINAL.includes(error)) end(reject, new Error(error));
    };
    socket.onclose = (event) => {
      if (event.reason.endsWith("newer session")) end(reject, new Error("elsewhere"));
      else end(resolve, "lost");
    };
  });
}

/**
 * Looks for a person to race. Resolves to a game id, or null when nobody came in time (or we never got through).
 * Rejects when you stop looking, and with "elsewhere", "signed_out", "no_profile" or "banned".
 */
export async function findRace({ device, getToken, signal, patience = PATIENCE_MS }) {
  const until = performance.now() + patience;
  while (performance.now() < until) {
    const idToken = await getToken().catch(() => null);
    signal.throwIfAborted();
    const found = idToken ? await waitInLine({ device, idToken, until, signal }) : "lost";
    if (found !== "lost") return found;
    await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    signal.throwIfAborted();
  }
  return null;
}
