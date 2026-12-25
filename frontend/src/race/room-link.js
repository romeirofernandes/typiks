import { Link } from "./link";
import { Pack } from "./typist";

/** Our end of a friends' room. `state.room` is what the server last said about it, `result` how the last race went. */
export class RoomLink extends Link {
  constructor({ code, device, getToken }) {
    super({ path: `/ws/room/${code}`, hello: { device }, getToken, state: { room: null, result: null } });
  }

  setSettings(settings) {
    this.send({ type: "SETTINGS", ...settings });
  }

  joinTeam(team) {
    this.send({ type: "TEAM", team });
  }

  start() {
    this.send({ type: "START" });
  }

  /** Done looking at the result; back to the room. */
  clearRace() {
    this.set({ race: null });
  }

  receive(room) {
    if (room.type !== "ROOM") return;
    const { me, race: on } = room;
    const racer = on?.racers.find(({ id }) => id === me);
    let { race } = this.state;
    if (racer) {
      const rivals = on.racers.filter(({ id, team }) => id !== me && (team === null || team !== racer.team));
      race = this.adopt(room, { ...on, keys: racer.keys, misses: racer.misses, rival: new Pack(rivals) });
      rivals.forEach(({ id, keys }) => race?.rival.add(0, keys, id));
    } else {
      this.adopt(room, null);
      // a race that ended without us hearing how (the server lost it): nothing to wait for
      if (race && race.phase !== "finished" && room.result?.at !== race.id) race = null;
    }
    if (this.state.stopped === "outdated") return;
    this.set({ online: true, stopped: null, room, race, result: room.result ?? this.state.result });
    if (race && room.result?.at === race.id) {
      const mine = room.result.order.find(({ id }) => id === me);
      race.settle({ outcome: outcomeFor(room.result, mine), count: mine.letters });
    } else this.flush();
  }
}

/** Above 0 when you, or your team, won. */
export function outcomeFor({ order, teams }, mine) {
  if (!teams) return order[0].id === mine.id ? 1 : -1;
  const [first, second] = teams;
  if (second && first.letters === second.letters && [first.team, second.team].includes(mine.team)) return 0;
  return first.team === mine.team ? 1 : -1;
}
