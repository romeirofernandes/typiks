import { blobatar } from "blobatar/blob";
import { ACCENTS } from "@/lib/accents";
import { siteUrl } from "@/lib/links";
import { getPreferences } from "@/lib/player-preferences";
import { Sky } from "@/sky/sky";

// 2 by 3, like a photo; components/ui/poster shows it in the same shape
export const POSTER = { width: 1080, height: 1620 };
const EDGE = 80;
const BONE = "#f4f3ee";
const DIM = "rgb(244 243 238 / 0.72)";
const THEIRS = "#ffab5e";

const load = (src) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error("Could not draw the picture"));
  image.src = src;
});

function drawSky(ctx) {
  ctx.fillStyle = "#08070b";
  ctx.fillRect(0, 0, POSTER.width, POSTER.height);
  const canvas = document.createElement("canvas");
  const sky = Sky.on(canvas);
  if (!sky) return;
  const [width, height] = [POSTER.width / 2, POSTER.height / 2];
  sky.resize(width, height, { x: width * 0.5, y: height * 1.06, s: 1 }, 2);
  sky.draw(0, 0.2, true);
  ctx.drawImage(canvas, 0, 0, POSTER.width, POSTER.height); // in the same breath: the canvas is empty again after this
  sky.destroy();
}

/** The race itself: how many letters each of you had, from the first second to the last. */
function drawRace(ctx, { mine, theirs, ms }, color, { top, height }) {
  const most = Math.max(mine.length, theirs?.length ?? 0, 1);
  const width = POSTER.width - EDGE * 2;
  const at = (time, count) => [EDGE + (time / ms) * width, top + height - (count / most) * height];
  const line = (keys) => {
    ctx.beginPath();
    ctx.moveTo(...at(0, 0));
    keys.forEach((time, i) => ctx.lineTo(...at(time, i + 1)));
    ctx.lineTo(...at(ms, keys.length));
  };
  ctx.lineWidth = 6;
  ctx.lineJoin = ctx.lineCap = "round";
  line(mine);
  ctx.lineTo(...at(ms, 0));
  ctx.closePath();
  const fill = ctx.createLinearGradient(0, top, 0, top + height);
  fill.addColorStop(0, `${color}55`);
  fill.addColorStop(1, `${color}00`);
  ctx.fillStyle = fill;
  ctx.fill();
  if (theirs) {
    line(theirs);
    ctx.strokeStyle = THEIRS;
    ctx.stroke();
  }
  line(mine);
  ctx.strokeStyle = color;
  ctx.stroke();
}

/**
 * One picture to send to people, as a PNG.
 * `name` and `wpm` are yours (null when there is none yet), `headline` is what you are proud of, `stats` are [label, value],
 * and `race` is { mine, theirs, ms } when there is a race to draw.
 */
export async function makePoster({ name, wpm, headline, stats, race }) {
  const { color, on } = ACCENTS[getPreferences().accent];
  const canvas = Object.assign(document.createElement("canvas"), POSTER);
  const ctx = canvas.getContext("2d");
  const [face] = await Promise.all([
    name && load(`data:image/svg+xml,${encodeURIComponent(blobatar(name, { size: 192 }))}`),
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

  drawSky(ctx);

  // the key off the landing, and the name next to it
  block(EDGE, EDGE, 60, 60, 15, `color-mix(in oklab, ${color} 58%, black)`);
  block(EDGE + 9, EDGE + 5, 42, 39, 10, `color-mix(in oklab, ${color} 88%, white)`);
  write("typiks", EDGE + 80, EDGE + 46, 48, { spacing: -0.02 });
  if (name) {
    ctx.drawImage(face, POSTER.width - EDGE - 72, EDGE - 6, 72, 72);
    write(name, POSTER.width - EDGE - 92, EDGE + 43, 38, { align: "right", fit: 480 });
  }

  const top = race ? 500 : 760;
  const wide = write(wpm === null ? "??" : String(Math.round(wpm)), EDGE - 14, top, race ? 340 : 500, { fill: color, spacing: -0.045 });
  write("wpm", EDGE + wide + 10, top, 72, { fill: DIM });
  write(headline, EDGE, top + 120, 68, { spacing: -0.025, fit: POSTER.width - EDGE * 2 });

  if (race) drawRace(ctx, race, color, { top: 720, height: 440 });

  const row = race ? 1280 : 1000;
  let x = EDGE;
  stats.forEach(([label, value]) => {
    const labelWide = write(label, x, row, 32, { fill: DIM, weight: 400 });
    const valueWide = write(value, x, row + 58, 50);
    x += Math.max(labelWide, valueWide) + 64;
  });

  const foot = POSTER.height - EDGE - 96;
  block(EDGE, foot, POSTER.width - EDGE * 2, 96, 24, color);
  write("Think you are faster?", EDGE + 36, foot + 61, 38, { fill: on });
  write(siteUrl().replace(/^https?:\/\//, ""), POSTER.width - EDGE - 36, foot + 61, 38, { fill: on, align: "right" });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not draw the picture"))), "image/png");
  });
}
