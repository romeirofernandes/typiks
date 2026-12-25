import { useSyncExternalStore } from "react";
import { openWebSocket } from "@/lib/websocket";
import { Emitter } from "@/race/emitter";

const PING_MS = 25_000; // the server counts on it, see PresenceHub
const ANSWER_MS = 10_000;
const RETRY_MS = [1000, 2000, 5000, 15_000, 30_000];

/**
 * Says you are here, and knows which friends are. One socket for the whole app.
 * Emits "change" when `online` (ids of friends who are here) is a new set, and "poke" { kind, … } when something
 * happened that concerns you.
 */
class Presence extends Emitter {
  online = new Set();
  #socket = null;
  #user = null;
  #tries = 0;
  #timers = [];

  /** Returns the way to leave again. */
  enter(user) {
    this.#user = user;
    this.#connect();
    window.addEventListener("online", this.#now);
    document.addEventListener("visibilitychange", this.#now);
    return () => {
      window.removeEventListener("online", this.#now);
      document.removeEventListener("visibilitychange", this.#now);
      this.#user = null;
      this.#drop();
      this.#set([]);
    };
  }

  /** Your friends changed: ask again who is here. */
  refresh() {
    if (this.#socket?.readyState === WebSocket.OPEN) this.#socket.send("WHO");
  }

  subscribe = (listener) => this.on("change", listener);
  getOnline = () => this.online;

  async #connect() {
    const user = this.#user;
    this.#drop();
    let token;
    try {
      token = await user.getIdToken();
    } catch {
      if (user === this.#user) this.#retry();
      return;
    }
    if (user !== this.#user || this.#socket) return;
    const socket = (this.#socket = openWebSocket("/ws/presence", ["typiks", token]));
    let answered = true;
    socket.onopen = () => {
      this.#timers.push(setInterval(() => {
        answered = false;
        socket.send("ping");
        this.#timers.push(setTimeout(() => { if (!answered) gone(); }, ANSWER_MS));
      }, PING_MS));
    };
    socket.onmessage = ({ data }) => {
      answered = true;
      this.#tries = 0;
      if (data !== "pong") this.#receive(JSON.parse(data));
    };
    const gone = () => {
      if (this.#socket !== socket) return;
      this.#drop();
      this.#retry();
    };
    socket.onclose = gone;
  }

  #receive({ type, ...message }) {
    if (type === "FRIENDS") this.#set(message.online);
    if (type === "FRIEND" && message.online !== this.online.has(message.id)) {
      const others = [...this.online].filter((id) => id !== message.id);
      this.#set(message.online ? [...others, message.id] : others);
    }
    if (type === "POKE") this.emit("poke", message);
  }

  #set(ids) {
    this.online = new Set(ids);
    this.emit("change");
  }

  #retry() {
    const wait = RETRY_MS[Math.min(this.#tries++, RETRY_MS.length - 1)];
    // spread out, or everyone comes back in the same second after a deploy
    this.#timers.push(setTimeout(() => this.#connect(), wait * (0.5 + Math.random())));
  }

  /** The network is back, or someone is looking at the page again: no reason to wait any longer. */
  #now = () => {
    if (!this.#socket && this.#user && document.visibilityState === "visible") this.#connect();
  };

  #drop() {
    this.#timers.splice(0).forEach((timer) => { clearTimeout(timer); clearInterval(timer); });
    const socket = this.#socket;
    this.#socket = null;
    socket?.close();
  }
}

export const presence = new Presence();

/** The ids of the friends who are here right now. */
export const useOnline = () => useSyncExternalStore(presence.subscribe, presence.getOnline);
