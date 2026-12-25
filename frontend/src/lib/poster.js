import { blobatar } from "blobatar/blob";
import { ACCENTS } from "@/lib/accents";
import { siteUrl } from "@/lib/links";
import { PACE, TOP_WPM } from "@/lib/pace";
import { getPreferences } from "@/lib/player-preferences";
import { DIGIT, NumberSky } from "@/sky/number-sky";

// 2 by 3, like a photo; components/ui/poster shows it in the same shape
export const POSTER = { width: 1080, height: 1620 };
const EDGE = 80;
const BONE = "#f4f3ee";
const DIM = "rgb(244 243 238 / 0.72)";
const THEIRS = "#ffab5e";
const WIDTH = POSTER.width - EDGE * 2;
const BASE = 640; // what the number stands on
const LINE = 1085;
const STATS = 1265;

const load = (src) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error("Could not draw the picture"));
  image.src = src;
});

const face = (name) => load(`data:image/svg+xml,${encodeURIComponent(blobatar(name, { size: 192 }))}`);

/** The light, with the number burning in it. False where there is no WebGL: then the number is still to be written. */
function drawLight(ctx, text, { left, base, size }) {
  ctx.fillStyle = "#08070b";
  ctx.fillRect(0, 0, POSTER.width, POSTER.height);
  const canvas = document.createElement("canvas");
  const sky = NumberSky.on(canvas);
  if (!sky) return false;
  const box = { left: left / 2, base: base / 2, size: size / 2, advance: (size / 2) * DIGIT };
  sky.show(text);
  sky.place(POSTER.width / 2, POSTER.height / 2, { box, line: STATS / 2 }, 2);
  sky.burn(9, { heat: 0.62, power: 0, still: true });
  ctx.drawImage(canvas, 0, 0, POSTER.width, POSTER.height); // in the same breath: the canvas is empty again after this
  sky.destroy();
  return true;
}

/**
 * One picture to send to people, as a PNG.
 * `name` and `wpm` are yours (null when there is none yet), `headline` is what you are proud of, `stats` are [label, value],
 * and `race` is { rival, mine, theirs } when you raced somebody: their name, and how many letters each of you typed.
 */
export async function makePoster({ name, wpm, headline, stats, race }) {
  const { color, on } = ACCENTS[getPreferences().accent];
  const canvas = Object.assign(document.createElement("canvas"), POSTER);
  const ctx = canvas.getContext("2d");
  const [mine, theirs, pace] = await Promise.all([
    face(name ?? "you"),
    race && face(race.rival),
    Promise.all(PACE.map(([who]) => face(who))),
    document.fonts.load('500 48px "Rubik Variable"'),
  ]);
  const write = (text, x, y, size, { fill = BONE, weight = 500, align = "left", spacing = 0, fit } = {}) => {
    const set = (px) => {
      ctx.font = `${weight} ${px}px "Rubik Variable", sans-serif`;
      ctx.letterSpacing = `${spacing * px}px`;
    };
    set(size);
    const wide = ctx.measureText(text).width;
    if (fit && wide > fit) set((size * fit) / wide);
    ctx.textAlign = align;
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
    return ctx.measureText(text).width;
  };
  const block = (x, y, width, height, radius, fill) => {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fillStyle = fill;
    ctx.fill();
  };

  const number = wpm === null ? "??" : String(Math.round(wpm));
  const size = Math.min(560, (WIDTH - 190) / (number.length * DIGIT)); // 190: "wpm", next to it
  const left = EDGE - size * 0.03;
  if (!drawLight(ctx, number, { left, base: BASE, size })) write(number, left, BASE, size, { fill: color });
  write("wpm", left + number.length * size * DIGIT + 24, BASE, 72, { fill: DIM });

  // the key off the landing, and the name next to it
  block(EDGE, EDGE, 60, 60, 15, `color-mix(in oklab, ${color} 58%, black)`);
  block(EDGE + 9, EDGE + 5, 42, 39, 10, `color-mix(in oklab, ${color} 88%, white)`);
  write("typiks", EDGE + 80, EDGE + 46, 48, { spacing: -0.02 });
  if (name) {
    ctx.drawImage(mine, POSTER.width - EDGE - 72, EDGE - 6, 72, 72);
    write(name, POSTER.width - EDGE - 92, EDGE + 43, 38, { align: "right", fit: 480 });
  }

  write(headline, EDGE, BASE + 125, 68, { spacing: -0.025, fit: WIDTH });

  if (race) {
    // two lanes, and how far each of you got
    const lane = 96;
    [[name ?? "you", mine, race.mine, color], [race.rival, theirs, race.theirs, THEIRS]].forEach(([who, look, count, fill], i) => {
      const y = LINE - 210 + i * (lane + 24);
      const reach = Math.max(lane, (count / Math.max(race.mine, race.theirs, 1)) * WIDTH);
      const trail = ctx.createLinearGradient(EDGE, 0, EDGE + reach, 0);
      trail.addColorStop(0, `${fill}14`);
      trail.addColorStop(1, `${fill}99`);
      block(EDGE, y, reach, lane, lane / 2, trail);
      ctx.drawImage(look, EDGE + reach - lane + 10, y + 10, lane - 20, lane - 20);
      write(who, reach < 420 ? EDGE + reach + 20 : EDGE + 36, y + 62, 38, { fit: 300 }); // next to a short one
    });
  } else {
    // the line off the landing: who you passed, and who is next
    const at = (speed) => EDGE + Math.min(1, speed / TOP_WPM) * WIDTH;
    block(EDGE, LINE - 2, WIDTH, 4, 2, "rgb(244 243 238 / 0.2)");
    PACE.forEach(([, speed], i) => {
      ctx.globalAlpha = number !== "??" && Number(number) >= speed ? 0.35 : 1;
      ctx.drawImage(pace[i], at(speed) - 32, LINE - 74, 64, 64);
      write(String(speed), at(speed), LINE - 92, 32, { fill: DIM, weight: 400, align: "center" });
    });
    ctx.globalAlpha = 1;
    const me = at(wpm ?? 0);
    block(me - 5, LINE - 150, 10, 150, 5, color);
    write("You", Math.min(me, EDGE + WIDTH - 60), LINE + 48, 34, { fill: color, align: me < EDGE + 40 ? "left" : "center" });
  }

  let x = EDGE;
  stats.forEach(([label, value]) => {
    const labelWide = write(label, x, STATS, 32, { fill: DIM, weight: 400 });
    const valueWide = write(value, x, STATS + 58, 50);
    x += Math.max(labelWide, valueWide) + 64;
  });

  const foot = POSTER.height - EDGE - 96;
  block(EDGE, foot, WIDTH, 96, 24, color);
  write("Think you are faster?", EDGE + 36, foot + 61, 38, { fill: on });
  write(siteUrl().replace(/^https?:\/\//, ""), POSTER.width - EDGE - 36, foot + 61, 38, { fill: on, align: "right" });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not draw the picture"))), "image/png");
  });
}
