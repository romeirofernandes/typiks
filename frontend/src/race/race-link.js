import { Link } from "./link";
import { Replay } from "./typist";

const START = {
  phase: null, // "waiting" | "countdown" | "finished" | "void"
  reason: null, // why it is void
  me: null,
  rival: null, // { id, username, rating, away, left }
  caught: [], // ids of who did not type themselves
  standing: null, // when that was you: what it means for you
  ratings: null,
  rematch: [], // ids of who wants one
};

const personOf = ({ id, username, rating, away, left }) => ({ id, username, rating, away, left });

/** Our end of a GameRoom: one ranked race against one other person. */
export class RaceLink extends Link {
  constructor({ gameId, getToken }) {
    super({ path: `/ws/game/${gameId}`, getToken, state: START });
  }

  rematch() {
    this.send({ type: "REMATCH" });
  }

  receive(message) {
    const { race, rival } = this.state;
    const current = race && message.at === race.id;
    switch (message.type) {
      case "STATE": return this.#sync(message);
      case "PRESENCE": return rival && this.set({ rival: { ...rival, away: message.away, left: message.left } });
      case "RESULT": return current && this.#finish(message);
      case "STANDING": return current && this.set({ standing: message.standing });
      case "RATINGS": return current && this.set({ ratings: message.ratings });
      case "REMATCH": return this.set({ rematch: message.ids });
      default: return undefined;
    }
  }

  #sync(message) {
    const { phase, reason, startAt, seed, seconds, me, rival, result, ratings, standing, rematch } = message;
    const on = startAt !== null && phase !== "waiting" && phase !== "void";
    const race = this.adopt(message, on ? { startAt, seed, seconds, keys: me.keys, misses: me.misses, rival: new Replay(rival.keys) } : null);
    if (this.state.stopped === "outdated") return;
    race?.rival.add(0, rival.keys);
    this.set({ online: true, stopped: null, phase, reason, race, me: personOf(me), rival: personOf(rival), ratings, standing, rematch, caught: result?.caught ?? [] });
    if (phase === "finished" && race) this.#finish({ ...result, keys: me.keys.length, rivalKeys: rival.keys });
    else this.flush();
  }

  #finish({ winner, caught = [], keys, rivalKeys }) {
    const { race, me } = this.state;
    this.set({ phase: "finished", caught });
    race.rival.keys = rivalKeys;
    race.settle({ outcome: winner === null ? 0 : winner === me.id ? 1 : -1, count: keys });
  }
}
