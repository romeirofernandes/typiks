import { WORDS_VERSION } from "@shared/race-words.js";
import { textFor } from "@shared/race.js";
import { openWebSocket } from "@/lib/websocket";
import { Emitter } from "./emitter";
import { OnlineRace } from "./online-race";

const FLUSH_MS = 40; // a few keys a message instead of one each, and still quicker than anyone can see
const PING_MS = 1000;
const FIRST_PINGS = [0, 60, 120, 200, 300]; // a good idea of the server's clock before the race needs it
const QUIET_PING_MS = 5000; // between races, when all we want to know is whether we are still connected
const SILENT_MS = 3500; // a ping unanswered for this long: the connection is gone, whatever the browser thinks
const RETRY_MS = [250, 500, 1000, 1000, 1000, 1000, 1500]; // stays quick: a race is only 15 seconds
const SIGN_IN_TRIES = 3;
const REPLACED = "Replaced by newer session";

/**
 * Our end of a room on the server. Keeps one race going over a connection that may come and go: everything we typed
 * stays here, and whatever the server has not seen goes out again after a reconnect.
 *
 * `state` is replaced, never changed, and "change" follows. Typing does not touch it. Every link has
 *   online, race, and stopped: "elsewhere" | "signed_out" | "outdated" | what the room said. Then it is over for good.
 * A link fills in receive(message), for what only its own room says.
 */
export class Link extends Emitter {
  #socket = null;
  #sent = 0; // how many of our keys the server has, as far as we know
  #sentMisses = 0;
  #flushTimer = 0;
  #retryTimer = 0;
  #pingTimers = [];
  #pingedAt = 0;
  #unanswered = null; // when the oldest ping still without an answer went out
  #tries = 0;
  #signInTries = 0;
  #clock = null; // { offset, rtt }: the server's clock minus ours, from the quickest answer so far
  #closed = false;

  constructor({ path, hello, getToken, state }) {
    super();
    this.path = path;
    this.hello = hello;
    this.getToken = getToken;
    this.state = { online: false, stopped: null, race: null, ...state };
  }

  subscribe = (listener) => this.on("change", listener);
  getState = () => this.state;

  open() {
    this.#closed = false;
    window.addEventListener("online", this.#retryNow);
    this.#connect();
  }

  /** Leaving the page on purpose. A refresh never gets here, so it does not count as leaving. */
  close() {
    this.#closed = true;
    window.removeEventListener("online", this.#retryNow);
    this.send({ type: "LEAVE" });
    this.#drop();
  }

  /** After another tab took over: take the race back. */
  resume() {
    this.set({ stopped: null });
    this.#connect();
  }

  // ----- the connection -----

  set(patch) {
    this.state = { ...this.state, ...patch };
    this.emit("change");
  }

  send(message) {
    if (this.#socket?.readyState !== WebSocket.OPEN) return false;
    this.#socket.send(JSON.stringify(message));
    return true;
  }

  #connect() {
    this.#drop();
    const socket = openWebSocket(this.path);
    this.#socket = socket;
    const mine = (listener) => (event) => { if (this.#socket === socket) listener(event); };
    socket.onopen = mine(() => {
      this.#pingTimers = [];
      this.#setClockSoon();
      this.#pingTimers.push(setInterval(this.#check, PING_MS));
      this.getToken(this.#signInTries > 0).then(
        mine((idToken) => this.send({ type: "HELLO", idToken, ...this.hello })),
        mine(() => this.#lost())
      );
    });
    socket.onmessage = mine((event) => {
      this.#unanswered = null;
      if (event.data !== "pong") this.#receive(JSON.parse(event.data));
    });
    socket.onclose = mine((event) => {
      if (event.reason === REPLACED) this.#stop("elsewhere");
      else this.#lost();
    });
    // a socket that never opens can take minutes to say so
    this.#unanswered = performance.now();
    this.#pingTimers = [setTimeout(this.#check, SILENT_MS + 1000)];
  }

  #drop() {
    clearTimeout(this.#retryTimer);
    this.#pingTimers.forEach((timer) => clearTimeout(timer));
    this.#pingTimers = [];
    this.#unanswered = null;
    const socket = this.#socket;
    this.#socket = null;
    socket?.close();
  }

  #lost() {
    this.#drop();
    if (this.#closed || this.state.stopped) return;
    if (this.state.online) this.set({ online: false });
    this.#retryTimer = setTimeout(() => this.#connect(), RETRY_MS[Math.min(this.#tries, RETRY_MS.length - 1)]);
    this.#tries += 1;
  }

  #retryNow = () => {
    if (!this.state.online && !this.state.stopped) this.#connect();
  };

  #stop(stopped) {
    this.#drop();
    this.set({ online: false, stopped });
  }

  #setClockSoon() {
    this.#pingTimers.push(...FIRST_PINGS.map((wait) => setTimeout(this.#ping, wait)));
  }

  /** Asks for the server's clock as well, for the race. */
  #ping = () => {
    const now = performance.now();
    if (this.send({ type: "PING", c: now })) this.#pinged(now);
  };

  #pinged(now) {
    this.#pingedAt = now;
    this.#unanswered ??= now;
  }

  #check = () => {
    const now = performance.now();
    const { race } = this.state;
    // also ends the race on time in a tab nobody is looking at, where frames stand still
    race?.tick(now);
    if (this.#unanswered !== null && now - this.#unanswered > SILENT_MS) return this.#lost();
    if (race && race.phase !== "finished") return this.#ping();
    // the room sleeps between races, and this does not wake it: a tab left open on a result costs nothing
    if (now - this.#pingedAt >= QUIET_PING_MS && this.#socket?.readyState === WebSocket.OPEN) {
      this.#socket.send("ping");
      this.#pinged(now);
    }
    return undefined;
  };

  // ----- what the server says -----

  #receive(message) {
    const { race } = this.state;
    switch (message.type) {
      case "PONG": return this.#setClock(message);
      case "KEYS": return race && message.at === race.id && race.rival.add(message.from, message.t, message.id);
      case "RESEND": return this.#resend(message.from);
      case "ERROR": return this.#refused(message.error);
      default: return this.receive(message);
    }
  }

  #refused(error) {
    // the server can also fail to check a perfectly good sign-in
    if (error === "signed_out" && ++this.#signInTries < SIGN_IN_TRIES) return this.#lost();
    return this.#stop(error);
  }

  #setClock({ c, s }) {
    const now = performance.now();
    const rtt = now - c;
    const offset = s - (c + rtt / 2);
    // the truth is within half a round trip of every answer. Two that cannot both be right: our clock stood still, in a laptop that slept
    const jumped = this.#clock && Math.abs(offset - this.#clock.offset) > (rtt + this.#clock.rtt) / 2;
    if (this.#clock && !jumped && rtt >= this.#clock.rtt) return;
    this.#clock = { rtt, offset };
    const { race } = this.state;
    // once it has started, moving the start would move every key already typed
    if (race?.phase === "countdown" && race.startAt > now) race.startAt = race.id - this.#clock.offset;
  }

  /**
   * The server told us everything there is to know, after a (re)connect or a change. Returns the race that is on: ours
   * if we already had it, or a new one. `race` is { startAt, seed, seconds, keys, misses, rival, outcome } or null.
   */
  adopt({ now, wordsVersion }, race) {
    this.#tries = 0;
    this.#signInTries = 0;
    this.#clock ??= { rtt: Infinity, offset: now - performance.now() };
    // another word list would show us other words than them
    if (wordsVersion !== WORDS_VERSION) {
      this.#stop("outdated");
      return null;
    }
    if (!race) return null;
    const { startAt, keys, misses } = race;
    let mine = this.state.race;
    if (mine?.id !== startAt || keys.length > mine.me.count) {
      mine = this.#newRace(race);
      this.#setClockSoon(); // it may be a while since the last race
    }
    this.#sent = keys.length;
    this.#sentMisses = misses;
    return mine;
  }

  #newRace({ startAt, seed, seconds, keys, misses, rival }) {
    const race = new OnlineRace({ id: startAt, text: textFor(seed, seconds), seconds, startAt: startAt - this.#clock.offset, keys, misses, rival });
    const later = () => { this.#flushTimer ||= setTimeout(() => this.flush(), FLUSH_MS); };
    race.on("key", later);
    race.on("wrong", later);
    race.on("phase", (phase) => { if (phase === "ended") this.flush(); });
    return race;
  }

  // ----- what we typed -----

  flush() {
    clearTimeout(this.#flushTimer);
    this.#flushTimer = 0;
    const { race } = this.state;
    if (!race || race.phase === "finished") return;
    const { keys, misses } = race.me;
    if (keys.length > this.#sent || misses > this.#sentMisses) {
      // when this cannot go out, the next STATE says where to go on from
      if (!this.send({ type: "KEYS", at: race.id, from: this.#sent, t: keys.slice(this.#sent), misses })) return;
      this.#sent = keys.length;
      this.#sentMisses = misses;
    }
    if (race.phase === "ended") this.send({ type: "DONE", at: race.id, count: keys.length, misses });
  }

  #resend(from) {
    this.#sent = from;
    this.flush();
  }
}
