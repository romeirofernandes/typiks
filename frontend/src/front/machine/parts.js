import { X, Y, at, block, face, line, mix, paint, shape } from "./iso";

export const INK = "#101114";
const LINE = "#7d7e86";
const SOFT = "#3b3c44";
const METAL = ["#292a31", "#1f2026", "#17181c"];
const LIME = "#d9e96e";
const CAPS = {
  lime: { tones: [LIME, "#aebc4b", "#87933a"], ink: INK },
  bone: { tones: ["#f2efe6", "#c4c0b4", "#99958a"], ink: INK },
};

const HALF = 122; // half the bed, across
const BED = [62, 72];
export const DECK = 76; // where the caps stand
export const PITCH = 35; // cap to cap, across
export const ROW = 41; // word to word, along
export const SLOTS = 6;
export const MOUTH = 66; // the arch the caps come out of
const BACK = -66;
const WALL = 128;
const RISE = 44;
const JAMB = 10;

const steps = 30;
const arc = (half, foot, rise) => Array.from({ length: steps + 1 }, (_, i) => {
  const t = Math.PI * (i / steps);
  // flatter than a circle, so the roof is a lid and not a barn
  return [half * Math.cos(t), foot + rise * Math.sin(t) ** 0.8];
});
const outer = arc(HALF - 6, WALL, RISE);
const inner = arc(HALF - 6 - JAMB, WALL - 6, RISE - 6);
const mouth = [[HALF - 6 - JAMB, DECK], ...inner, [-(HALF - 6 - JAMB), DECK]];
const hole = face(mouth.map(([y, z]) => [MOUTH, y, z]));

/** everything the open end of the tunnel lets you see: the hole itself and all the belt after it */
const FAR = 1400;
const sweep = new Path2D(hole);
for (let i = 0; i < mouth.length; i++) {
  const [a, b] = [mouth[i], mouth[(i + 1) % mouth.length]];
  let points = [[MOUTH, ...a], [MOUTH, ...b], [FAR, ...b], [FAR, ...a]].map((p) => at(...p));
  const area = points.reduce((sum, [x, y], n) => sum + x * points[(n + 1) % 4][1] - points[(n + 1) % 4][0] * y, 0);
  if (area < 0) points = points.reverse(); // all wound one way, or overlaps cancel out
  sweep.addPath(shape(points));
}

function buildBed(from, to) {
  const legs = [];
  for (let x = from + 34; x < to; x += 168) {
    for (const y of [-HALF + 20, HALF - 20]) legs.push(block({ x: x - 7, y: y - 7, w: 14, d: 14, r: 6.9, z0: 0, z1: BED[0] }, METAL));
  }
  return {
    legs,
    shadow: face([[from + 40, -HALF + 30, 0], [to, -HALF + 30, 0], [to, HALF + 40, 0], [from + 40, HALF + 40, 0]]),
    bed: block({ x: from, y: -HALF, w: to - from, d: HALF * 2, r: 16, z0: BED[0], z1: BED[1] }, METAL),
    belt: block({ x: from + 9, y: -HALF + 13, w: to - from - 18, d: HALF * 2 - 26, r: 8, z0: BED[1], z1: DECK }, ["#1a1b20", "#17181c", "#121317"]),
    from: from + 18,
    to: to - 18,
  };
}

const roof = outer.slice(1).map((b, i) => {
  const a = outer[i];
  const [dy, dz] = [b[0] - a[0], b[1] - a[1]];
  const length = Math.hypot(dy, dz);
  const [ny, nz] = [dz / length, -dy / length];
  return { shown: ny * 0.612 + nz * 0.5 > 0, up: Math.max(0, nz), quad: face([[BACK, ...a], [BACK, ...b], [MOUTH, ...b], [MOUTH, ...a]]) };
}).filter((strip) => strip.shown);
const edge = HALF - 6;
const wall = face([[BACK, edge, BED[1]], [MOUTH, edge, BED[1]], [MOUTH, edge, WALL], [BACK, edge, WALL]]);
const frame = new Path2D(face([[edge, BED[1]], ...outer, [-edge, BED[1]]].map(([y, z]) => [MOUTH, y, z])));
frame.addPath(hole);
const archAt = (x) => line(outer.slice(0, 23).map(([y, z]) => [x, y, z]));
// the last bit of roof you can see before it turns away
const crest = outer[roof.length];
const outline = line([[BACK, edge, BED[1]], ...outer.slice(0, roof.length + 1).map(([y, z]) => [BACK, y, z]), [MOUTH, ...crest]]);
const front = new Path2D(face([[edge, BED[1]], ...outer, [-edge, BED[1]]].map(([y, z]) => [MOUTH, y, z])));

function onWall(ctx, x, z) {
  const [px, py] = at(x, edge, z);
  ctx.transform(X[0], X[1], 0, 1.095, px, py);
}

const cache = new Map();
/** Caps are drawn once per letter and stamped after that. */
function capSprite(char, color, scale) {
  const key = `${char}${color}${scale}`;
  if (cache.has(key)) return cache.get(key);
  const size = 84;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.ceil(size * scale);
  const ctx = canvas.getContext("2d");
  const { tones, ink } = CAPS[color];
  ctx.scale(scale, scale);
  ctx.translate(size / 2, size / 2 + 8);
  paint(ctx, block({ x: -16, y: -16, w: 32, d: 32, r: 6, z0: 0, z1: 17, taper: 4 }, tones));
  // the dish your finger sits in
  const dish = block({ x: -10, y: -10, w: 20, d: 20, r: 5, z0: 17, z1: 17 }, tones);
  ctx.strokeStyle = mix(tones[0], tones[1], 0.55);
  ctx.lineWidth = 0.8;
  ctx.stroke(dish.top);
  if (char) {
    ctx.transform(-Y[0], -Y[1], X[0], X[1], ...at(0, 0, 17));
    ctx.fillStyle = ink;
    ctx.font = '600 19px "Rubik Variable", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(char, 0, 6.2);
  }
  if (cache.size > 240) cache.clear();
  cache.set(key, canvas);
  return canvas;
}
export const forgetCaps = () => cache.clear();

export function drawCap(ctx, { char, color, y }, x, scale) {
  const [px, py] = at(x, y, DECK);
  ctx.drawImage(capSprite(char, color, scale), px - 42, py - 50, 84, 84);
}

let bedKey;
let bed;
export function drawBed(ctx, from, to, travel, hair) {
  if (bedKey !== `${from}/${to}`) {
    bedKey = `${from}/${to}`;
    bed = buildBed(from, to);
  }
  // a pool of light on the floor, and the table's shadow in it
  const [fx, fy] = at(40, 0, 0);
  ctx.save();
  ctx.translate(fx, fy);
  ctx.scale(1, 0.55);
  const pool = ctx.createRadialGradient(0, 0, 60, 0, 0, 620);
  pool.addColorStop(0, "#23242b");
  pool.addColorStop(1, "rgb(35 36 43 / 0)");
  ctx.fillStyle = pool;
  ctx.fillRect(-620, -620, 1240, 1240);
  ctx.restore();
  ctx.fillStyle = "rgb(12 13 15 / 0.75)";
  ctx.fill(bed.shadow);
  for (const leg of bed.legs) paint(ctx, leg, SOFT, hair);
  paint(ctx, bed.bed, LINE, hair);
  paint(ctx, bed.belt, SOFT, hair);
  const slats = new Path2D();
  const gap = ROW / 2;
  for (let x = bed.from + (((travel % gap) + gap) % gap); x < bed.to; x += gap) {
    slats.moveTo(...at(x, -HALF + 13, DECK));
    slats.lineTo(...at(x, HALF - 13, DECK));
  }
  ctx.strokeStyle = "#2b2c33";
  ctx.lineWidth = hair;
  ctx.stroke(slats);
}

function drawMouth(ctx, power) {
  ctx.fillStyle = "#0a0b0d";
  ctx.fill(hole);
  if (power > 0.01) {
    const [bx, by] = at(MOUTH, 0, DECK);
    const glow = ctx.createRadialGradient(bx, by, 0, bx, by, 150);
    glow.addColorStop(0, `rgb(217 233 110 / ${0.62 * power})`);
    glow.addColorStop(1, "rgb(217 233 110 / 0)");
    ctx.fillStyle = glow;
    ctx.fill(hole);
  }
}

/** Caps go on after the tunnel, but only where its open end would let you see them. */
export function drawOutput(ctx, drawCaps) {
  ctx.save();
  ctx.clip(sweep);
  drawCaps();
  ctx.restore();
}

export function drawTunnel(ctx, { reading, lit, wrong, hair }) {
  for (const { quad, up } of roof) {
    ctx.fillStyle = ctx.strokeStyle = mix(METAL[1], "#30313a", up);
    ctx.lineWidth = 0.6;
    ctx.fill(quad);
    ctx.stroke(quad);
  }
  drawMouth(ctx, lit);
  ctx.fillStyle = METAL[1];
  ctx.fill(wall);
  ctx.fillStyle = METAL[2];
  ctx.fill(frame, "evenodd");
  ctx.lineWidth = hair;
  ctx.strokeStyle = SOFT;
  for (const x of [BACK + 14, MOUTH - 14]) ctx.stroke(archAt(x));
  ctx.stroke(line([[BACK, edge, WALL], [MOUTH, edge, WALL]]));
  ctx.strokeStyle = LINE;
  ctx.stroke(outline);
  ctx.stroke(line([[BACK, edge, BED[1]], [MOUTH, edge, BED[1]]]));
  ctx.stroke(front);
  ctx.stroke(hole);

  ctx.save();
  onWall(ctx, -2, 101);
  ctx.beginPath();
  ctx.roundRect(-54, -17, 108, 34, 6);
  ctx.fillStyle = "#0a0b0d";
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = '600 21px "Rubik Variable", sans-serif';
  ctx.fillStyle = wrong ? "#ff6a4d" : mix("#4b4d45", LIME, lit);
  ctx.fillText(reading, 0, 7.5);
  ctx.restore();
}
