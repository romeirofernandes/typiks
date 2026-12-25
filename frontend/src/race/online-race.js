import { Race } from "./race";

/** Their keys arrive in small bunches. Showing them this much later plays them back evenly instead. */
const RIVAL_DELAY_MS = 120;

/** A race against someone who is here now. You type against your own clock; the server has the last word. */
export class OnlineRace extends Race {
  constructor({ id, text, seconds, startAt, keys, misses, rival }) {
    super({ text, seconds, startAt, keys, misses, rival });
    this.id = id;
    this.outcome = null;
    this.missed = 0; // letters that never reached the server
  }

  showRival(elapsed) {
    this.rival.goTo(elapsed - RIVAL_DELAY_MS);
  }

  timeUp() {
    this.enter("ended");
  }

  /** The verdict. `count` is how many of our letters the server has. */
  settle({ outcome, count }) {
    if (this.phase === "finished") return;
    this.outcome = outcome;
    this.missed = Math.max(0, this.me.count - count);
    this.me.keys.length = Math.min(this.me.keys.length, count);
    this.rival.goTo(Infinity);
    this.enter("finished");
  }
}
