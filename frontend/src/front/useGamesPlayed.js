import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { openWebSocket } from "@/lib/websocket";

const PING_MS = 25_000; // or the connection is taken for dead
const RETRY_MS = [2000, 5000, 15_000, 60_000];

/** Calls back with the number every time it changes, for as long as someone is looking at the page. Returns the way to stop. */
function listen(onCount) {
  let socket = null;
  let tries = 0;
  let timer, pings;
  const drop = () => {
    clearTimeout(timer);
    clearInterval(pings);
    const old = socket;
    socket = null;
    old?.close();
  };
  const connect = () => {
    drop();
    const mine = (socket = openWebSocket("/ws/games"));
    mine.onopen = () => { if (mine === socket) pings = setInterval(() => mine.send("ping"), PING_MS); };
    mine.onmessage = ({ data }) => {
      tries = 0;
      if (mine === socket && data !== "pong") onCount(Number(data));
    };
    mine.onclose = () => {
      if (mine !== socket) return;
      drop();
      // spread out, or everyone comes back in the same second after a deploy
      timer = setTimeout(connect, RETRY_MS[Math.min(tries++, RETRY_MS.length - 1)] * (0.5 + Math.random()));
    };
  };
  const look = () => (document.visibilityState === "visible" ? connect() : drop());
  document.addEventListener("visibilitychange", look);
  look();
  return () => {
    document.removeEventListener("visibilitychange", look);
    drop();
  };
}

/** How many games have been played on typiks, as they are played. Undefined until we know. */
export function useGamesPlayed() {
  const [live, setLive] = useState();
  const { data } = useQuery({
    queryKey: ["platform-stats"],
    queryFn: () => apiFetch("/api/stats").then(({ data: stats }) => Number(stats?.totalGames) || 0),
    staleTime: Infinity, // only to start with
  });
  useEffect(() => listen(setLive), []);
  return live ?? data;
}
