import { makeBench } from "./bench";
import { GAP, HOUSE_H, INK, KEY, LIME, SPACE_KEY, TAPE, bakeParts } from "./parts";
import { clamp } from "./relief";

// Goes round and round. Letters and spaces only, so the thumb keyboard can type it too.
const TEXT = "type here and every letter comes out as a key keep going and fill the belt then go race someone who thinks they are fast ";
const ALREADY_OUT = "fast fingers on typiks"; // so the belt is never bare
const FACE = '"Rubik Variable", sans-serif';
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const letterAt = (i) => TEXT[((i % TEXT.length) + TEXT.length) % TEXT.length];

/** Where the machine stands, how big, how wide its housing is and how big the words are. */
function layoutFor(w, h, view, thumbs) {
  const tall = w < 900 && w / h < 1.3; // the same line front.css draws
  if (view !== "landing") {
    if (tall) return { s: 0.52, x: w * 0.6, y: h * 0.172, house: 260, font: 50 };
    return { s: clamp(Math.min(w / 1440, h / 800), 0.55, 1.7), x: w * 0.385, y: h * 0.5, house: 300, font: 56 };
  }
  if (tall) {
    const s = clamp(w / 620, 0.56, 1.15);
    return { s, x: w * 0.42, y: thumbs ? (h + 10) / 2 : h * 0.56, house: 168, font: 50 };
  }
  const s = clamp(Math.min(w / 1440, h / 830), 0.4, 1.8);
  return { s, x: w * 0.46, y: h * 0.4, house: 300, font: 58, cable: true };
}

/**
 * The landing's machine, seen from straight above. The words wait on a paper tape on the right; type the one
 * at the opening and the tape pulls left, and that letter comes out of the other side as a key.
 */
export class Machine {
  constructor(canvas, bench) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.bench = makeBench(bench);
    this.index = 0;
    this.keys = [];
    this.length = 0; // of everything that has come out
    [...ALREADY_OUT].forEach((char) => this.make(char));
    this.out = this.length;
    this.pulled = null;
    this.power = 0;
    this.flash = 0;
    this.drift = 0;
    this.times = [];
    this.lastKey = this.wrongAt = this.madeAt = -1e9;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.frame = requestAnimationFrame(this.tick);
    document.fonts.load(`500 16px ${FACE}`).then(() => {
      this.parts?.forgetLetters();
      this.starts = null;
    });
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.baking);
    this.observer.disconnect();
  }

  setView(view, thumbs) {
    if (this.view === view && this.thumbs === thumbs) return;
    this.view = view;
    this.thumbs = thumbs;
    this.resize();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h || !this.view) return;
    this.w = w;
    this.h = h;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.layout = layoutFor(w, h, this.view, this.thumbs);
    const size = `${(this.layout.s * this.dpr).toFixed(2)}/${this.layout.house}`;
    if (size !== this.size) {
      const bake = () => {
        this.size = size;
        this.house = this.layout.house;
        this.parts = bakeParts(this.layout.s * this.dpr, this.house);
      };
      // while a window is being dragged the old parts stretch to fit, and get redrawn once it settles
      clearTimeout(this.baking);
      if (this.parts && this.house === this.layout.house) this.baking = setTimeout(bake, 160);
      else bake();
    }
    this.starts = null;
    this.pulled = null;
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
    this.letter = char;
    this.madeAt = this.lastKey = now;
    this.flash = 1;
    this.times.push(now);
    if (this.times.length > 26) this.times.shift();
  }

  make(char) {
    const width = char === " " ? SPACE_KEY : KEY;
    this.length += width + GAP;
    this.keys.push({ char, width, end: this.length });
    if (this.keys.length > 80) this.keys.splice(0, 20);
  }

  wpm(now) {
    if (now - this.lastKey > 2500) this.times.length = 0;
    if (this.times.length < 5) return 0;
    return Math.min(999, Math.round(((this.times.length - 1) / 5) * (60000 / (this.times.at(-1) - this.times[0] || 1))));
  }

  tick = (now) => {
    this.frame = requestAnimationFrame(this.tick);
    if (!this.layout) return;
    const dt = Math.min(0.05, (now - (this.last ?? now)) / 1000);
    this.last = now;
    const ease = (rate) => (calm.matches ? 1 : 1 - Math.exp(-rate * dt));
    const before = this.out;
    this.out += (this.length - this.out) * ease(17);
    this.flash *= Math.exp(-9 * dt);
    this.power += ((now - this.lastKey < 1500 ? 1 : 0) - this.power) * ease(7);
    if (!calm.matches) this.drift += dt * 0.012 + (this.out - before) * 0.00012;

    const { s, x, y } = this.layout;
    this.bench?.({ w: this.w, h: this.h, dpr: Math.min(this.dpr, 1.5), x, y, unit: s, drift: this.drift, power: this.power });
    this.draw(now, ease);
    this.canvas.dataset.ready = "";
  };

  /** where each letter starts along the tape, measured once per size */
  measure() {
    const { ctx, layout: { font } } = this;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = `450 ${font}px ${FACE}`;
    // a touch of air between letters, since you read these one at a time
    this.starts = Array.from({ length: TEXT.length + 1 }, (_, i) => ctx.measureText(TEXT.slice(0, i)).width + i * font * 0.035);
    ctx.restore();
  }

  startOf(i) {
    const lap = Math.floor(i / TEXT.length);
    return lap * this.starts[TEXT.length] + this.starts[i - lap * TEXT.length];
  }

  draw(now, ease) {
    const { ctx, dpr, parts, layout: { s, x, y, house, cable } } = this;
    if (!this.starts) this.measure();
    const target = this.startOf(this.index);
    this.pulled ??= target;
    this.pulled += (target - this.pulled) * ease(20);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.translate(x, y);
    ctx.scale(s, s);
    const [left, right] = [-x / s, (this.w - x) / s];
    const half = house / 2;

    if (cable) this.drawCable(-y / s);
    parts.track(ctx, left, right, 0, this.out, this.pulled);

    for (const { char, width, end } of this.keys) {
      const edge = -half - 8 - (this.out - end) - width;
      if (edge + width > left - 30 && edge < 0) parts.key(ctx, char, edge);
    }
    this.drawTape(now, half, right);
    const wrong = now - this.wrongAt < 180;
    parts.house(ctx, {
      power: this.power, flash: this.flash, wrong, reading: `${this.wpm(now)} wpm`,
      letter: this.letter, letterAge: (now - this.madeAt) / 420,
    });
  }

  drawCable(top) {
    const { ctx } = this;
    ctx.save();
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(64, -HOUSE_H / 2 + 6);
    ctx.bezierCurveTo(64, -HOUSE_H / 2 - 70, 128, top + 90, 118, top - 30);
    for (const [width, color, dx, dy] of [[15, "rgb(0 0 0 / 0.35)", 7, 9], [13, "#0c0d0f", 0, 0], [9.5, "#24252b", -0.6, -0.4], [2.4, "#4b4d57", -2.4, 0]]) {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = "#15161a";
    ctx.beginPath();
    ctx.roundRect(51, -HOUSE_H / 2 - 15, 26, 24, 5);
    ctx.fill();
    ctx.restore();
  }

  drawTape(now, half, right) {
    const { ctx, view, dpr, layout: { font, s } } = this;
    ctx.save();
    ctx.shadowColor = "rgb(0 0 0 / 0.5)";
    ctx.shadowBlur = 10 * s * dpr;
    ctx.shadowOffsetY = 4 * s * dpr;
    const paper = ctx.createLinearGradient(0, -TAPE / 2, 0, TAPE / 2);
    paper.addColorStop(0, "#f6f3ea");
    paper.addColorStop(1, "#dcd7c8");
    ctx.fillStyle = paper;
    ctx.fillRect(0, -TAPE / 2, right + 40, TAPE);
    ctx.restore();

    // sprocket holes, so you can see it being pulled
    ctx.fillStyle = "#24252a";
    ctx.beginPath();
    const pitch = 22;
    for (let hole = half - 20 - (this.pulled % pitch); hole < right + pitch; hole += pitch) {
      for (const y of [-TAPE / 2 + 7.5, TAPE / 2 - 7.5]) {
        ctx.moveTo(hole + 2.6, y);
        ctx.arc(hole, y, 2.6, 0, Math.PI * 2);
      }
    }
    ctx.fill();
    if (view !== "landing") return;

    const wrong = now - this.wrongAt < 180;
    const origin = half + font * 0.95 + (wrong && !calm.matches ? Math.sin(now / 13) * 2.5 : 0) - this.pulled;
    const base = font * 0.31;
    ctx.font = `450 ${font}px ${FACE}`;
    ctx.textAlign = "left";
    for (let i = Math.max(0, this.index - 4); ; i++) {
      const at = origin + this.startOf(i);
      if (at > right) break;
      const char = letterAt(i);
      if (i === this.index) {
        const width = this.startOf(i + 1) - this.startOf(i);
        const idle = now - this.lastKey > 1500 && !calm.matches;
        ctx.fillStyle = wrong ? "#e5341d" : INK;
        ctx.globalAlpha = idle ? 0.84 + 0.16 * Math.cos(now / 280) : 1;
        ctx.beginPath();
        ctx.roundRect(at - font * 0.09, -font * 0.53, width + font * 0.13, font * 1.06, font * 0.15);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = wrong ? "white" : LIME;
        if (char === " ") ctx.fillRect(at + 1, font * 0.27, width - 3, font * 0.07);
        else ctx.fillText(char, at, base);
      } else if (char !== " ") {
        ctx.fillStyle = i < this.index ? "rgb(16 17 20 / 0.24)" : INK;
        ctx.fillText(char, at, base);
      }
    }
  }
}
