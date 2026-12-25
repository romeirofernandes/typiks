import { DECK, GAP, HOUSE, KEY, SLAT, SPACE_KEY, drawBelt, drawHouse, drawKey, make } from "./drawing";
import { X, flat } from "./iso";
import { Sky } from "@/sky/sky";

// Goes round and round. Letters and spaces only, so the thumb keyboard can type it too.
const TEXT = "type here and every letter comes out as a key keep going and fill the belt then go race someone who thinks they are fast ";
const ALREADY_OUT = "fast fingers on typiks"; // so the belt is never bare
const SIZE = 78; // of the words
const NAME = (HOUSE + 20 + "typiks".length * (KEY + GAP)) * X[0] + 60; // from the machine to the left edge of the T
const MOUTH = HOUSE * X[0] + 60; // from the machine to its right edge
const FIRST = HOUSE + 104; // where the letter you type next waits, clear of the arch in front of it
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const letterAt = (i) => TEXT[i % TEXT.length];
const along = (x) => `translate(${(x * X[0]).toFixed(2)} ${(x * X[1]).toFixed(2)})`;

/** Where the machine stands and how big it is. */
function layoutFor(w, h, view, thumbs) {
  const tall = w < 900 && w / h < 1.3; // the same line front.css draws
  // the belt climbs to the right, so it has to stand low enough there to pass under the header
  const under = (s, x, y) => ({ s, x, y: Math.max(y, 64 - ((w - x) * X[1]) / X[0] + 96 * s) });
  if (view !== "landing") {
    // beside or above the form there is room for exactly the machine and the name
    const room = tall ? w : w * 0.54;
    const s = Math.min(tall ? 0.5 : 1.5, h / 760, (room - 48) / (NAME + MOUTH));
    const x = 24 + NAME * s;
    return tall ? under(s, x, 0) : { s, x, y: h * 0.5 + ((NAME - MOUTH) / 2) * s * (X[1] / X[0]) };
  }
  if (tall) return { s: Math.min(1.1, w / 640), x: w * 0.46, y: thumbs ? h / 2 + 32 : h * 0.6 };
  return under(Math.min(1.9, w / 1370, h / 850), w * 0.54, h * 0.62);
}

/**
 * The landing's conveyor. The words lie on the belt on the right; type the one at the opening and the belt
 * pulls left, and that letter comes out of the other side as a key.
 */
export class Machine {
  constructor(svg) {
    this.svg = svg;
    // its own canvas every time: one that has lost its context can never be drawn on again
    this.canvas = document.createElement("canvas");
    this.canvas.className = "front-sky";
    svg.before(this.canvas);
    this.sky = Sky.on(this.canvas);
    this.index = 0;
    this.keys = [];
    this.length = 0; // of everything that has come out
    this.pulled = 0;
    this.power = 0;
    this.times = [];
    this.lastKey = this.wrongAt = -1e9;

    this.scene = make("g", {}, svg);
    this.beltLayer = make("g", {}, this.scene);
    this.words = make("g", { class: "words", "font-size": SIZE }, make("g", { transform: flat(0, SIZE * 0.27, DECK) }, this.scene));
    this.caret = make("rect", { class: "caret", y: -SIZE * 0.88, height: SIZE * 1.22, rx: 9 }, this.words);
    Object.assign(this, drawHouse(make("g", {}, this.scene)));
    this.keyLayer = make("g", { "clip-path": "url(#front-sight)" }, this.scene);
    this.letters = new Map();
    [...ALREADY_OUT].forEach((char) => this.make(char));
    this.out = this.length;

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(svg);
    this.frame = requestAnimationFrame(this.tick);
    document.fonts.load('450 16px "Rubik Variable"').then(() => this.measure());
    this.measure();
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.svg.replaceChildren();
    this.sky?.destroy();
    this.canvas.remove();
  }

  setView(view, thumbs) {
    this.view = view;
    this.thumbs = thumbs;
    this.words.style.display = view === "landing" ? "" : "none";
    this.resize();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.svg;
    if (!w || !h || !this.view) return;
    const { s, x, y } = layoutFor(w, h, this.view, this.thumbs);
    this.scene.setAttribute("transform", `translate(${x} ${y}) scale(${s})`);
    this.sky?.resize(w, h, { x, y, s });
    this.from = -x / s / X[0] - 110;
    this.to = (w - x) / s / X[0] + 110;
    this.beltLayer.replaceChildren();
    this.slats = drawBelt(this.beltLayer, this.from, this.to);
    this.reading.textContent = "";
    this.shown = null;
  }

  /** where each letter starts along the belt */
  measure() {
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = `450 ${SIZE}px "Rubik Variable", sans-serif`;
    this.starts = Array.from({ length: TEXT.length + 1 }, (_, i) => ctx.measureText(TEXT.slice(0, i)).width + i * SIZE * 0.1);
    this.letters.forEach((node) => node.remove());
    this.letters.clear();
    this.pulled = this.startOf(this.index);
    this.shown = null;
  }

  startOf(i) {
    return Math.floor(i / TEXT.length) * this.starts[TEXT.length] + this.starts[i % TEXT.length];
  }

  /** the letter it is waiting for */
  get next() {
    return letterAt(this.index);
  }

  /** Type a letter. Returns whether it was the right one. */
  press(raw) {
    const char = raw.toLowerCase();
    if (char !== this.next) {
      this.wrongAt = performance.now();
      return false;
    }
    this.index += 1;
    this.feed(char);
    return true;
  }

  /** Put a letter straight in, like one typed into the sign up form. "•" comes out blank. */
  feed(char) {
    const now = performance.now();
    this.make(char);
    this.lastKey = now;
    this.times.push(now);
    if (this.times.length > 26) this.times.shift();
  }

  make(char) {
    const width = char === " " ? SPACE_KEY : KEY;
    this.length += width + GAP;
    const node = drawKey(char, width);
    this.keyLayer.prepend(node); // the newest is furthest away, so it goes behind
    this.keys.push({ node, width, end: this.length });
    // wide enough for any screen, then the oldest go
    if (this.keys.length > 44) this.keys.shift().node.remove();
  }

  wpm(now) {
    if (now - this.lastKey > 2500) this.times.length = 0;
    if (this.times.length < 5) return 0;
    return Math.min(999, Math.round(((this.times.length - 1) / 5) * (60000 / (this.times.at(-1) - this.times[0] || 1))));
  }

  tick = (now) => {
    this.frame = requestAnimationFrame(this.tick);
    if (!this.slats) return;
    const dt = Math.min(0.05, (now - (this.last ?? now)) / 1000);
    this.last = now;
    const ease = (rate) => (calm.matches ? 1 : 1 - Math.exp(-rate * dt));
    this.out += (this.length - this.out) * ease(17);
    this.pulled += (this.startOf(this.index) - this.pulled) * ease(20);
    this.power += ((now - this.lastKey < 1500 ? 1 : 0) - this.power) * ease(8);
    this.render(now);
    this.sky?.draw(dt, this.power, calm.matches);
  };

  render(now) {
    const moved = `${this.out.toFixed(1)}/${this.pulled.toFixed(1)}`;
    if (moved !== this.shown) {
      this.shown = moved;
      for (const { node, width, end } of this.keys) node.setAttribute("transform", along(-HOUSE - 20 - (this.out - end) - width));
      this.slats[0].setAttribute("transform", along(-(this.out % SLAT)));
      this.slats[1].setAttribute("transform", along(-(this.pulled % SLAT)));
      this.words.setAttribute("transform", `translate(${(FIRST - this.pulled).toFixed(2)})`);
      this.setLetters();
    }
    const wrong = now - this.wrongAt < 180;
    if (wrong !== this.wrong) {
      this.wrong = wrong;
      this.svg.toggleAttribute("data-wrong", wrong);
    }
    const idle = now - this.lastKey > 1500;
    if (idle !== this.idle) {
      this.idle = idle;
      this.svg.toggleAttribute("data-idle", idle);
    }
    const reading = `${this.wpm(now)} wpm`;
    if (this.reading.textContent !== reading) this.reading.textContent = reading;
    const power = this.power.toFixed(2);
    if (power !== this.lit) {
      this.lit = power;
      this.svg.style.setProperty("--power", power);
    }
    this.svg.dataset.ready = "";
  }

  /** keep only the letters that are on the page, and point at the one that is next */
  setLetters() {
    const last = this.pulled + this.to;
    for (let i = Math.max(0, this.index - 3); this.startOf(i) < last; i++) {
      if (this.letters.has(i) || letterAt(i) === " ") continue;
      const node = make("text", { x: this.startOf(i).toFixed(2) }, this.words);
      node.textContent = letterAt(i);
      this.letters.set(i, node);
    }
    this.letters.forEach((node, i) => {
      if (i < this.index - 3) {
        node.remove();
        this.letters.delete(i);
        return;
      }
      const state = i < this.index ? "done" : i === this.index ? "next" : "";
      if (node.getAttribute("class") !== state) node.setAttribute("class", state);
    });
    this.caret.setAttribute("x", (this.startOf(this.index) - 4).toFixed(2));
    this.caret.setAttribute("width", (this.startOf(this.index + 1) - this.startOf(this.index) + 8 - SIZE * 0.1).toFixed(2));
  }
}
