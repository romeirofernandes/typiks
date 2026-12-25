import { COUNTDOWN_MS, compareRuns } from "@shared/race.js";
import { Race } from "./race";
import { Replay } from "./typist";

/** A race that needs nobody else online: against a recording, or alone. With a `startAt` it is one that already began. */
export class LocalRace extends Race {
  constructor({ rivalKeys = null, ...race }) {
    super({ ...race, rival: rivalKeys && new Replay(rivalKeys) });
  }

  begin(now = performance.now()) {
    if (this.phase !== "ready") return;
    this.startAt = now + COUNTDOWN_MS;
    this.enter("countdown");
  }

  get outcome() {
    return this.rival ? compareRuns(this.me.keys, this.rival.keys) : null;
  }
}
