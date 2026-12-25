import { Emitter } from "./emitter";
import { Typist } from "./typist";

/**
 * What every race has in common, online or not. The screen only knows this:
 *   phase      "ready" | "countdown" | "racing" | "ended" (time is up, waiting for the verdict) | "finished"
 *   me, rival  { count, keys, wpm(elapsed) }, rival is null when you race alone
 *   outcome    above 0 you won, below 0 you lost, 0 a draw, null when there was nobody to beat
 *   startAt    on the performance clock
 *   press(char, at)
 * and it says "phase", "key" and "wrong" when those happen.
 */
export class Race extends Emitter {
  constructor({ text, seconds, startAt = Infinity, keys, misses, rival = null }) {
    super();
    this.text = text;
    this.durationMs = seconds * 1000;
    this.me = new Typist(text, keys, misses);
    this.rival = rival;
    this.startAt = startAt;
    this.phase = startAt === Infinity ? "ready" : "countdown";
  }

  elapsed(now = performance.now()) {
    return Math.min(this.durationMs, now - this.startAt);
  }

  press(char, at = performance.now()) {
    // a key pressed on time counts even when the frame that would have started the race is still to come
    this.tick(at);
    if (this.phase !== "racing" || at < this.startAt) return null;
    const result = this.me.press(char, at - this.startAt);
    if (result) this.emit(result === "wrong" ? "wrong" : "key", { char, result, streak: this.me.streak });
    return result;
  }

  /** Called every frame; also moves the race on when its time has come. */
  tick(now = performance.now()) {
    if (this.phase === "countdown" && now >= this.startAt) this.enter("racing");
    if (this.phase === "countdown" || this.phase === "racing" || this.phase === "ended") this.showRival(now - this.startAt);
    if (this.phase === "racing" && now >= this.startAt + this.durationMs) this.timeUp();
  }

  showRival(elapsed) {
    this.rival?.goTo(elapsed);
  }

  /** Over before its time, because you walked away. */
  stop() {
    this.enter("finished");
  }

  timeUp() {
    this.enter("finished");
  }

  enter(phase) {
    this.phase = phase;
    this.emit("phase", phase);
  }
}
