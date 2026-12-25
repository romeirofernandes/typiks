import { DECK, INK, MOUTH, PITCH, ROW, SLOTS, drawBed, drawCap, drawOutput, drawTunnel, forgetCaps } from "./parts";
import { rope } from "./rope";

// Typed a line at a time. Six letters is the widest word the belt can carry.
const LINES = [
  "type to turn it on",
  "every key makes a cap",
  "space moves the belt",
  "okay now go faster",
  "keep the line full",
  "your hands know this",
  "now try it on a human",
];
const ALREADY_OUT = ["type", "fast", "to", "win"]; // so the belt is never bare
const FLIGHT = 300; // a letter's trip from the string into the machine
const EMERGE = 260;
const DRAW = 46; // how far back in the tunnel a cap starts
const FIRST_ROW = MOUTH + 30;
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

const out3 = (t) => 1 - (1 - t) ** 3;
const clamp = (t) => Math.min(1, Math.max(0, t));
const slot = (i, count) => ((count - 1) / 2 - i) * PITCH;

function layoutFor(w, h, view, thumbs) {
  const tall = w < 900 && w / h < 1.3; // the same line front.css draws
  if (view !== "landing") {
    if (tall) return { s: 0.62, ox: w * 0.4, oy: h * 0.235, from: -170, words: false };
    const s = Math.min(1.45, w / 1050, h / 640);
    return { s, ox: w * 0.25, oy: h * 0.56, from: -210, words: false };
  }
  if (tall) {
    const floor = thumbs ? h - 330 : h * 0.78;
    const s = Math.min(w / 590, (floor - 150) / 360, 1.4);
    const ox = w * 0.66;
    const oy = floor - 62 * s;
    const land = 168;
    const belt = [ox - 0.894 * land * s, oy - (0.447 * land + 1.095 * (DECK + 8)) * s];
    const r = 30 * s;
    return { s, ox, oy, from: -190, land, words: true, font: Math.max(16, 20 * s), loop: { x: 10 + r, y: belt[1] - 34 * s, r }, dip: [w * 0.15, belt[1] + 48 * s], belt };
  }
  const s = Math.min(w / 960, h / 600);
  const ox = w * 0.6;
  const oy = h * 0.635;
  const belt = [ox - 0.894 * 205 * s, oy - (0.447 * 205 + 1.095 * (DECK + 8)) * s];
  const r = 54 * s;
  return { s, ox, oy, from: -225, land: 205, words: true, font: 20 * s, loop: { x: w * 0.03 + r, y: Math.max(68, h * 0.13) + r, r }, dip: [w * 0.17, belt[1] + 62 * s], belt };
}

/**
 * The landing's machine. Words come in on a string from the left; type a letter and it runs into the
 * tunnel and comes out as a keycap. A word is one row across the belt, and space moves the belt on.
 */
export class Machine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.line = 0;
    this.index = 0;
    this.ropeAt = null;
    this.flying = [];
    this.queue = [];
    this.caps = [];
    this.keys = [];
    this.belt = 0;
    this.beltTo = 0;
    this.power = 0;
    this.kick = 0;
    this.wrongAt = -1e9;
    this.loose = 0;
    this.lastKey = -1e9;
    ALREADY_OUT.forEach((word, i) => {
      const anchor = -(ALREADY_OUT.length - i) * ROW;
      [...word].forEach((char, n) => this.caps.push({ char, color: i % 2 ? "lime" : "bone", y: slot(n, word.length), anchor, born: -1e9 }));
    });
    this.words = ALREADY_OUT.length;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.frame = requestAnimationFrame(this.tick);
    document.fonts.load('600 16px "Rubik Variable"').then(() => {
      forgetCaps();
      this.measured = null;
    });
  }

  destroy() {
    cancelAnimationFrame(this.frame);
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
    const { s, belt, land } = this.layout;
    // far enough along to be off the page, whichever edge it leaves by
    this.to = Math.ceil((Math.max(w, h * 1.4) / s) * 1.3);
    if (this.layout.words) this.rope = rope({ ...this.layout, end: [belt[0] + 0.894 * (land - 55) * s, belt[1] + 0.447 * (land - 55) * s] });
    this.measured = null;
    this.ropeAt = null;
  }

  text(line) {
    return LINES[line % LINES.length];
  }

  /** the letter it is waiting for */
  get next() {
    return this.text(this.line)[this.index] ?? " ";
  }

  /** Type a letter on the string. Returns whether it was the right one. */
  press(raw) {
    const now = performance.now();
    const char = raw.toLowerCase();
    if (char !== this.next) {
      this.wrongAt = now;
      return false;
    }
    if (char !== " ") this.flying.push({ line: this.line, index: this.index, char, start: now });
    const text = this.text(this.line);
    if (char === " ") this.make(" ", now + FLIGHT);
    else {
      const from = text.lastIndexOf(" ", this.index) + 1;
      const end = text.indexOf(" ", this.index);
      this.make(char, now + FLIGHT, slot(this.index - from, (end < 0 ? text.length : end) - from));
    }
    this.index += 1;
    if (this.index > text.length) {
      this.line += 1;
      this.index = 0;
    }
    this.count(now);
    return true;
  }

  /** A letter with nowhere to come from, like one typed into the sign up form. */
  feed(char) {
    const now = performance.now();
    if (this.loose === SLOTS) {
      this.make(" ", now);
      this.loose = 0;
    }
    this.make(char, now, slot(this.loose, SLOTS));
    this.loose += 1;
    this.count(now);
  }

  /** the next field starts on a fresh row */
  newRow() {
    if (this.loose) this.make(" ", performance.now());
    this.loose = 0;
  }

  make(char, due, y) {
    this.queue.push({ char, due: calm.matches ? 0 : due, y });
  }

  count(now) {
    this.lastKey = now;
    this.keys.push(now);
    if (this.keys.length > 26) this.keys.shift();
  }

  wpm(now) {
    if (now - this.lastKey > 2500) this.keys.length = 0;
    if (this.keys.length < 5) return 0;
    return Math.min(999, Math.round(((this.keys.length - 1) / 5) * (60000 / (this.keys.at(-1) - this.keys[0] || 1))));
  }

  tick = (now) => {
    this.frame = requestAnimationFrame(this.tick);
    if (!this.layout) return;
    const dt = Math.min(0.05, (now - (this.last ?? now)) / 1000);
    this.last = now;

    while (this.queue.length && this.queue[0].due <= now) {
      const { char, y } = this.queue.shift();
      if (char === " ") {
        this.beltTo += ROW;
        this.words += 1;
      } else {
        this.caps.push({ char: char === "•" ? "" : char, color: this.words % 2 ? "lime" : "bone", y, anchor: this.beltTo, born: now });
        this.kick = 1;
      }
    }
    const ease = (rate) => (calm.matches ? 1 : 1 - Math.exp(-rate * dt));
    this.belt += (this.beltTo - this.belt) * ease(13);
    this.kick *= Math.exp(-14 * dt);
    this.power += ((now - this.lastKey < 1500 ? 1 : 0) - this.power) * ease(7);
    if (this.caps.length > 160) this.caps.splice(0, 40);
    this.draw(now, ease);
    this.canvas.dataset.ready = "";
  };

  draw(now, ease) {
    const { ctx, dpr, layout: { s, ox, oy, from, words } } = this;
    const hair = 1.1 / s;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, this.w, this.h);

    const inScene = (paintIt) => {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(s, s);
      ctx.lineJoin = ctx.lineCap = "round";
      paintIt();
      ctx.restore();
    };
    inScene(() => drawBed(ctx, from, this.to, this.belt, hair));
    if (words) this.drawWords(now, ease);
    inScene(() => {
      const hop = calm.matches ? 0 : -this.kick * 2.4;
      ctx.translate(0, hop);
      drawTunnel(ctx, { reading: `${this.wpm(now)} wpm`, lit: this.power, wrong: now - this.wrongAt < 180, hair });
      ctx.translate(0, -hop);
      drawOutput(ctx, () => {
        for (const cap of this.caps
          .map((c) => ({ ...c, x: FIRST_ROW + this.belt - c.anchor - (calm.matches ? 0 : DRAW * (1 - out3(clamp((now - c.born) / EMERGE)))) }))
          .sort((a, b) => a.x + a.y - b.x - b.y)) {
          if (ox + (cap.x - cap.y) * 0.894 * s < this.w + 60 * s) drawCap(ctx, cap, cap.x, s * dpr);
        }
      });
    });
  }

  /** where every letter sits along its own line, measured once per size */
  measure() {
    const { ctx, layout: { font } } = this;
    ctx.font = `500 ${font}px "Rubik Variable", sans-serif`;
    ctx.letterSpacing = `${font * 0.02}px`;
    const space = ctx.measureText(" ").width;
    this.measured = LINES.map((text) => ({
      starts: [...text, ""].map((_, i) => ctx.measureText(text.slice(0, i)).width),
      width: ctx.measureText(text).width + space * 2.2,
      space,
    }));
    ctx.letterSpacing = "0px";
  }

  drawWords(now, ease) {
    if (!this.measured) this.measure();
    const { ctx, rope: path, layout: { font, s } } = this;
    const of = (line) => this.measured[line % LINES.length];
    // ropeAt is where the current line starts; a finished line is pulled through and the next follows it in
    const rest = path.total - 118 * s - of(this.line).width;
    if (this.ropeAt === null) Object.assign(this, { ropeAt: rest, ropeLine: this.line });
    while (this.ropeLine < this.line) {
      this.ropeLine += 1;
      this.ropeAt -= of(this.ropeLine).width;
    }
    this.ropeAt += (rest - this.ropeAt) * ease(9);

    const bob = (along) => (calm.matches ? 0 : Math.sin(now / 900 - along / 130) * 2.6 * s * clamp((path.total - 200 * s - along) / 200));
    const glyph = (char, along, width, lift = 0) => {
      if (along < 0 || along > path.total) return;
      const [x, y, angle] = path.at(along + width / 2);
      ctx.save();
      ctx.translate(x, y + bob(along));
      ctx.rotate(angle);
      ctx.fillText(char, -width / 2, font * 0.34 - lift);
      ctx.restore();
    };
    ctx.font = `500 ${font}px "Rubik Variable", sans-serif`;

    let start = this.ropeAt;
    for (let line = this.line; line < this.line + 6 && start + of(line).width > 0; line++) {
      const { starts } = of(line);
      const current = line === this.line;
      if (current) this.caret(start, of(line), now);
      [...this.text(line)].forEach((char, i) => {
        if (char === " " || (current && i === this.index)) return;
        ctx.fillStyle = current ? (i < this.index ? "rgb(242 239 230 / 0.16)" : "#f2efe6") : `rgb(242 239 230 / ${(0.1 + 0.3 * clamp((start + starts[i]) / (path.total * 0.62))).toFixed(3)})`;
        glyph(char, start + starts[i], starts[i + 1] - starts[i]);
      });
      start -= of(line + 1).width;
    }
    if (this.line) {
      let back = this.ropeAt + of(this.line).width;
      ctx.fillStyle = "rgb(242 239 230 / 0.16)";
      const { starts } = of(this.line - 1);
      [...this.text(this.line - 1)].forEach((char, i) => glyph(char, back + starts[i], starts[i + 1] - starts[i]));
    }

    this.flying = this.flying.filter((f) => now - f.start < FLIGHT);
    ctx.fillStyle = "#d9e96e";
    if (!calm.matches) for (const f of this.flying) {
      const { starts, width } = of(f.line);
      const from = (f.line === this.line ? this.ropeAt : this.ropeAt + of(this.line).width) + starts[f.index];
      const t = (now - f.start) / FLIGHT;
      glyph(f.char, from + (path.total - from) * t * t * (2 - t), Math.min(width, starts[f.index + 1] - starts[f.index]), Math.sin(Math.PI * Math.min(1, t * 1.25)) * font * 1.15);
    }
  }

  caret(start, { starts, space }, now) {
    const { ctx, rope: path, layout: { font } } = this;
    const char = this.next;
    const width = char === " " ? space : starts[this.index + 1] - starts[this.index];
    const along = start + starts[this.index];
    if (along < 0) return;
    const wrong = now - this.wrongAt < 180;
    const idle = now - this.lastKey > 1500 && !calm.matches;
    const [x, y, angle] = path.at(along + width / 2);
    ctx.save();
    ctx.translate(x + (wrong ? Math.sin(now / 14) * 2 : 0), y);
    ctx.rotate(angle);
    ctx.globalAlpha = idle ? 0.72 + 0.28 * Math.cos(now / 260) : 1;
    ctx.fillStyle = wrong ? "#e5341d" : "#d9e96e";
    ctx.beginPath();
    ctx.roundRect(-width / 2 - font * 0.09, -font * 0.62, width + font * 0.18, font * 1.28, font * 0.18);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = wrong ? "white" : INK;
    if (char === " ") ctx.fillRect(-width / 2 + 1, font * 0.36, width - 2, Math.max(2, font * 0.08));
    else ctx.fillText(char, -width / 2, font * 0.34);
    ctx.restore();
  }
}
