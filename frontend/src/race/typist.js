import { accuracyOf, wpmOf } from "@shared/race.js";

/** One person going through one text. Holds no clock of its own: every key comes in with its time. */
export class Typist {
  constructor(text, keys = [], misses = 0) {
    this.text = text;
    this.keys = keys;
    this.misses = misses;
    this.streak = 0; // clean words in a row
    this.bestStreak = 0;
    this.clean = true; // this word, so far
  }

  get count() {
    return this.keys.length;
  }

  get next() {
    return this.text[this.keys.length];
  }

  /**
   * One key, `at` ms into the race. Returns "right", "word" (right, and it finished a word without a miss),
   * "wrong", or null when there is nothing left to type.
   */
  press(char, at) {
    const wanted = this.next;
    if (wanted === undefined) return null;
    if (char.toLowerCase() !== wanted) {
      this.misses += 1;
      this.streak = 0;
      this.clean = false;
      return "wrong";
    }
    // the browser can hand two keys over with the same stamp, or a hair out of order
    this.keys.push(Math.max(Math.round(at), this.keys.at(-1) ?? 0));
    if (wanted !== " ") return "right";
    const clean = this.clean;
    this.clean = true;
    if (!clean) return "right";
    this.streak += 1;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    return "word";
  }

  /** Average so far. Settles after the first second, so it never opens on 300. */
  wpm(elapsed) {
    return wpmOf(this.count, Math.max(elapsed, 1000));
  }

  get accuracy() {
    return accuracyOf(this.count, this.misses);
  }
}

/** Someone else's race. Their keys come back at the moment they were pressed. */
export class Replay {
  constructor(keys) {
    this.keys = keys;
    this.count = 0;
  }

  /** For someone who is still racing. `keys` starts at letter `from`; what we already have can come again. */
  add(from, keys) {
    if (from <= this.keys.length) this.keys.push(...keys.slice(this.keys.length - from));
  }

  goTo(elapsed) {
    if (elapsed < 0) this.count = 0;
    while (this.count < this.keys.length && this.keys[this.count] <= elapsed) this.count += 1;
  }

  wpm(elapsed) {
    return wpmOf(this.count, Math.max(elapsed, 1000));
  }
}

/** Several people at once. To race against, it is whoever is in front: that is the one to catch. */
export class Pack {
  constructor(people) {
    this.people = new Map(people.map(({ id, keys }) => [id, new Replay(keys)]));
    this.front = people[0].id;
  }

  add(from, keys, id) {
    this.people.get(id)?.add(from, keys);
  }

  goTo(elapsed) {
    for (const [id, person] of this.people) {
      person.goTo(elapsed);
      // level is not in front, or two people side by side would swap places all the time
      if (person.count > this.count) this.front = id;
    }
  }

  get count() {
    return this.people.get(this.front).count;
  }

  wpm(elapsed) {
    return this.people.get(this.front).wpm(elapsed);
  }
}

/** Keys at about `wpm`, with a person's rhythm: quick inside a word, a breath between words, some stumbles. */
export function pacerKeys(text, wpm, durationMs, random = Math.random) {
  const letterMs = 60_000 / (wpm * 5);
  const keys = [];
  let at = 250 + random() * 250;
  for (let i = 0; i < text.length; i++) {
    const breath = text[i - 1] === " " ? 1.35 : 0.93;
    const stumble = random() < 0.02 ? 3 : 1;
    at += letterMs * breath * stumble * (0.55 + random() * 0.8);
    if (at > durationMs) break;
    keys.push(Math.round(at));
  }
  return keys;
}
