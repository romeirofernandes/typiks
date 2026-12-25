import { X, Y, at, block, face, faces, flat, line, ring, upright } from "./iso";

const NS = "http://www.w3.org/2000/svg";
export const DECK = 18; // the belt's own height above its frame
export const HOUSE = 132; // half the machine, along the belt
export const KEY = 88;
export const SPACE_KEY = 176;
export const GAP = 12;
export const SLAT = 26;
const HALF = 96; // half the belt, across
const FRAME = 116; // half the frame
const FLOOR = -190;
const THICK = 40;
const WALL = 82;
const RISE = 70;
const JAMB = 12;

export function make(name, attributes = {}, parent) {
  const node = document.createElementNS(NS, name);
  for (const key in attributes) node.setAttribute(key, attributes[key]);
  parent?.append(node);
  return node;
}
const draw = (parent, d, className) => make("path", { d, class: className }, parent);

function solid(parent, shape, edge = "l2") {
  const box = block(shape);
  box.sides.forEach((d, i) => d && draw(parent, d, `s${i}`));
  draw(parent, box.top, "top");
  draw(parent, box.outline + box.top, edge);
}

const round = (radius, point, steps = 16) => face(Array.from({ length: steps }, (_, i) => {
  const t = (i * 2 * Math.PI) / steps;
  return point(radius * Math.cos(t), radius * Math.sin(t));
}));

/** The frame, its legs and the belt, from one end of the page to the other. Returns the two moving sets of slats. */
export function drawBelt(parent, from, to) {
  const pitch = 208;
  for (let x = Math.ceil((from - 104) / pitch) * pitch + 104; x < to + 60; x += pitch) {
    for (const y of [-FRAME + 20, FRAME - 20]) {
      solid(parent, { x: x - 19, y: y - 19, w: 38, d: 38, r: 18.9, z0: FLOOR, z1: FLOOR + 9 }, "l3");
      solid(parent, { x: x - 15, y: y - 15, w: 30, d: 30, r: 14.9, z0: FLOOR + 9, z1: FLOOR + 17 }, "l3");
      solid(parent, { x: x - 11, y: y - 11, w: 22, d: 22, r: 10.9, z0: FLOOR + 9, z1: -THICK }, "l3");
      solid(parent, { x: x - 15, y: y - 15, w: 30, d: 30, r: 14.9, z0: -THICK - 24, z1: -THICK - 17 }, "l3");
    }
  }
  const end = { x: from - 40, w: to - from + 80, r: 2 };
  solid(parent, { ...end, y: -FRAME, d: FRAME * 2, z0: -THICK, z1: 0 }, "l1");
  // Along the side: a lip, roller ends, and a seam every fourth one. Nothing where the machine's foot covers it.
  const side = (points) => points.map(([x, z]) => [x, FRAME, z]);
  draw(parent, line(side([[from - 40, -5], [to + 40, -5]])) + line(side([[from - 40, 5 - THICK], [to + 40, 5 - THICK]])), "l4");
  const paint = { roller: "", pin: "", seam: "" };
  for (let k = Math.ceil(from / 52); k * 52 < to + 20; k++) {
    const x = k * 52;
    if (Math.abs(x) < HOUSE + 32) continue;
    const at = (cx) => (a, b) => [cx + a, FRAME, -THICK / 2 + b];
    paint.roller += round(9.5, at(x), 24);
    paint.pin += round(3, at(x));
    if (k % 4 === 0 && Math.abs(x + 26) > HOUSE + 32) {
      paint.seam += line(side([[x + 26, -5], [x + 26, 5 - THICK]]));
      for (const [dx, dz] of [[-6, 8], [6, 8], [-6, -8], [6, -8]]) paint.pin += round(1.5, (a, b) => [x + 26 + dx + a, FRAME, -THICK / 2 + dz + b], 8);
    }
  }
  draw(parent, paint.roller, "roller");
  draw(parent, paint.pin + paint.seam, "l3");
  // Guide blocks. The far ones go in before the belt so they stand behind it, the near ones after.
  const guides = (y, z1) => {
    for (let k = Math.ceil(from / 104); k * 104 < to + 40; k++) {
      const x = k * 104 + 52;
      if (Math.abs(x) < HOUSE + 40) continue;
      solid(parent, { x: x - 19, y: y - 6, w: 38, d: 12, r: 3, z0: 0, z1 }, "l2");
      solid(parent, { x: x - 11, y: y - 2.5, w: 22, d: 5, r: 2, z0: z1, z1: z1 + 3 }, "l3");
    }
  };
  guides(-106, 25);
  solid(parent, { ...end, y: -HALF, d: HALF * 2, z0: 0, z1: DECK }, "l2");

  guides(106, 8);
  let bolts = "";
  for (let k = Math.ceil(from / 104); k * 104 < to + 40; k++) {
    for (const x of [k * 104 - 14, k * 104 + 14]) if (Math.abs(x) > HOUSE + 24) bolts += round(3, (a, b) => [x + a, 106 + b, 0], 12);
  }
  draw(parent, bolts, "l3");

  const slats = (a, b) => {
    let d = "";
    for (let x = a; x < b; x += SLAT) d += line([[x, 9 - HALF, DECK], [x, HALF - 9, DECK]]);
    return draw(make("g", {}, parent), d, "l4").parentNode;
  };
  const moving = [slats(-Math.ceil((40 - from) / SLAT) * SLAT, SLAT), slats(0, to + 60)];
  draw(parent, line([[from - 40, HALF - 9, DECK], [to + 40, HALF - 9, DECK]]) + line([[from - 40, 9 - HALF, DECK], [to + 40, 9 - HALF, DECK]]), "l4");
  return moving;
}

/** One keycap, standing at x 0. */
export function drawKey(char, width) {
  const key = make("g", { class: char === " " ? "key key-space" : "key" });
  solid(key, { x: 0, y: -KEY / 2, w: width, d: KEY, r: 13, z0: DECK, z1: DECK + 32, taper: 9 }, "edge");
  // the dish your finger sits in
  draw(key, face(ring(16, -KEY / 2 + 15, width - 32, KEY - 31, 13).map((p) => [...p, DECK + 32])), "dish");
  if (char !== " " && char !== "•") {
    make("text", { transform: flat(width / 2, 11, DECK + 32), "text-anchor": "middle" }, key).textContent = char.toUpperCase();
  }
  return key;
}

/** The arch over the belt, after the scanner from anatomycn. */
export function drawHouse(parent) {
  const steps = 32;
  const arc = (half, foot, rise) => Array.from({ length: steps + 1 }, (_, i) => {
    const t = (Math.PI * i) / steps;
    return [half * Math.cos(t), foot + rise * Math.sin(t) ** 0.85];
  });
  const outer = arc(FRAME, WALL, RISE);
  const inner = arc(FRAME - JAMB, WALL - 5, RISE - 6);
  const mouth = [[FRAME - JAMB, DECK], ...inner, [JAMB - FRAME, DECK]];
  const across = (points, x) => points.map(([y, z]) => [x, y, z]);

  // Painted from the far end forward, so every piece covers what is behind it and no line runs through another.
  const facing = (points) => points.slice(1).reduce((end, b, i) => (faces(0, b[1] - points[i][1], points[i][0] - b[0]) ? i + 1 : end), 0);
  const last = facing(outer);
  const hoop = arc(FRAME + 7, WALL, RISE + 8);
  const over = hoop.slice(0, facing(hoop) + 1);
  const visible = outer.slice(0, last + 1);
  const roof = (from, to) => {
    draw(parent, face(across([[FRAME, 0], ...outer, [-FRAME, 0]], from)), "cap");
    const strips = ["", "", "", "", "", ""];
    visible.slice(1).forEach((b, i) => {
      const a = visible[i];
      const nz = (a[0] - b[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]);
      strips[Math.min(5, Math.floor(Math.max(0, nz) * 6))] += face([[from, ...a], [from, ...b], [to, ...b], [to, ...a]]);
    });
    strips.forEach((d, i) => d && draw(parent, d, `roof r${i}`));
    draw(parent, line([[from, ...outer[last]], [to, ...outer[last]]]), "l1");
  };
  const RIB = 14;
  const ribs = [35, 95, 155, 215].map((x) => x - HOUSE);
  let end = HOUSE;
  for (const x of ribs.reverse()) {
    roof(x + RIB, end);
    if (end === HOUSE) draw(parent, line(across(visible, HOUSE)), "l1");
    draw(parent, face([...across(over, x), ...across(over, x + RIB).reverse()]), "rib-top");
    draw(parent, face([...across(hoop, x), ...across(outer, x).reverse()]), "rib-face");
    end = x;
  }
  roof(-HOUSE, end);
  draw(parent, face([[-HOUSE, FRAME, 0], [HOUSE, FRAME, 0], [HOUSE, FRAME, WALL], [-HOUSE, FRAME, WALL]]), "wall");
  draw(parent, line([[HOUSE, FRAME, 0], [HOUSE, FRAME, WALL - 9]]), "l1");
  // the beam the ribs land on
  solid(parent, { x: -HOUSE, y: FRAME, w: HOUSE * 2, d: 9, r: 1, z0: WALL - 9, z1: WALL }, "l1");
  // a lamp on the roof, lit while you type
  const crown = WALL + RISE - 3;
  solid(parent, { x: -5, y: -17, w: 38, d: 34, r: 5, z0: crown, z1: crown + 9 }, "l2");
  solid(make("g", { class: "lamp" }, parent), { x: 6, y: -8, w: 16, d: 16, r: 7.9, z0: crown + 9, z1: crown + 19 }, "l2");
  // the open end, where the keys come out
  const front = face(across([[FRAME, 0], ...outer, [-FRAME, 0]], -HOUSE));
  draw(parent, front + face(across(mouth, -HOUSE)), "frame");
  drawInside(parent, mouth, across);
  draw(parent, front + face(across(mouth, -HOUSE)), "l1");

  // the foot it stands on, two screens, a row of buttons
  solid(parent, { x: -HOUSE - 12, y: FRAME, w: HOUSE * 2 + 24, d: 15, r: 2, z0: -THICK - 6, z1: 9 }, "l1");
  const wall = (x, z, w, h, c) => draw(parent, face([[x, FRAME, z], [x + w, FRAME, z], [x + w, FRAME, z + h], [x, FRAME, z + h]]), c);
  wall(-114, 21, 64, 42, "glass");
  [44, 30, 38, 20, 42].forEach((w, i) => draw(parent, line([[-104, FRAME, 28 + i * 7], [-104 + w, FRAME, 28 + i * 7]]), "trace"));
  for (let i = 0; i < 4; i++) wall(104, 21 + i * 11.5, 10, 7.5, "slot");
  let screws = "";
  for (const x of [-124, 122]) for (const z of [16, 66]) screws += round(1.7, (a, b) => [x + a, FRAME, z + b], 8);
  draw(parent, screws, "l3");
  let vents = "";
  for (let k = 0; k < 9; k++) vents += line([[-HOUSE + 16 + k * 9, FRAME + 15, -THICK + 8], [-HOUSE + 16 + k * 9, FRAME + 15, -8]]);
  draw(parent, vents, "vent");
  draw(parent, face([[-20, FRAME + 15, -THICK + 6], [122, FRAME + 15, -THICK + 6], [122, FRAME + 15, -6], [-20, FRAME + 15, -6]]), "l3");
  let bolts = "";
  for (const x of [-12, 114]) for (const z of [-THICK + 14, -14]) bolts += round(2.2, (a, b) => [x + a, FRAME + 15, z + b], 10);
  draw(parent, bolts, "l3");
  const panel = make("g", { transform: upright(26, FRAME, 42), class: "panel" }, parent);
  make("rect", { x: -64, y: -21, width: 128, height: 42 }, panel);

  // rivets round the open end
  let rivets = "";
  const middle = arc(FRAME - JAMB / 2, WALL - 2, RISE - 3);
  for (const [y, z] of [[FRAME - JAMB / 2, 26], [FRAME - JAMB / 2, 56], ...[4, 9, 14, 19].map((k) => middle[k])]) rivets += round(1.8, (a, b) => [-HOUSE, y + a, z + b], 8);
  draw(parent, rivets, "l3");

  // what the open end lets you see: the hole, and everything in front of it
  const sight = make("clipPath", { id: "front-sight" }, parent);
  mouth.forEach((a, i) => {
    const b = mouth[(i + 1) % mouth.length];
    draw(sight, face([[-HOUSE, ...a], [-HOUSE, ...b], [-4000, ...b], [-4000, ...a]]));
  });
  draw(sight, face(across(mouth, -HOUSE)));
  return { reading: make("text", { y: 8.5, "text-anchor": "middle" }, panel) };
}

/** What you see through the open end: the far wall and the belt running back, lit from deep inside. */
function drawInside(parent, mouth, across) {
  const hole = make("clipPath", { id: "front-hole" }, parent);
  draw(hole, face(across(mouth, -HOUSE)));
  const inside = make("g", { class: "inside", "clip-path": "url(#front-hole)" }, parent);
  const defs = make("defs", {}, inside);
  const fade = (id, a, b, stops) => {
    const [[x1, y1], [x2, y2]] = [at(...a), at(...b)];
    const node = make("linearGradient", { id, gradientUnits: "userSpaceOnUse", x1, y1, x2, y2 }, defs);
    stops.forEach(([offset, name, opacity]) => make("stop", { offset, class: name, "stop-opacity": opacity }, node));
  };
  // light changes with depth only. On the floor that runs square to the opening, on the wall straight across the page.
  const deep = (id, from, to, onFloor, stops) => {
    const n = onFloor ? [Y[1], -Y[0]] : [1, 0];
    const size = Math.hypot(...n);
    const step = (X[0] * n[0] + X[1] * n[1]) / size;
    const start = at(-HOUSE, -FRAME + JAMB, DECK);
    const point = (depth) => start.map((v, k) => v + (n[k] / size) * step * depth);
    const [[x1, y1], [x2, y2]] = [point(from), point(to)];
    const node = make("linearGradient", { id, gradientUnits: "userSpaceOnUse", x1, y1, x2, y2 }, defs);
    stops.forEach(([offset, name, opacity]) => make("stop", { offset, class: name, "stop-opacity": opacity }, node));
  };
  deep("in-wall", 0, 84, false, [[0, "dark", 1], [0.35, "dim", 1], [0.75, "warm", 1], [1, "hot", 1]]);
  deep("in-floor", 0, 74, true, [[0, "dark", 1], [0.3, "dim", 1], [1, "warm", 1]]);
  fade("in-top", [-HOUSE, 0, WALL + RISE - 6], [-HOUSE, 0, WALL + 4], [[0, "black", 0.7], [1, "black", 0]]);
  fade("in-foot", [-HOUSE, -FRAME + JAMB, DECK], [-HOUSE, -FRAME + JAMB, DECK + 26], [[0, "black", 0.6], [1, "black", 0]]);
  deep("in-glow", 8, 78, true, [[0, "hot", 0], [0.55, "hot", 0.38], [1, "white", 0.9]]);

  const whole = face(across(mouth, -HOUSE));
  const paint = (d, id) => make("path", { d, fill: `url(#${id})` }, inside);
  paint(whole, "in-wall");
  // ribs standing off the wall, each with a lit side and a shadow behind it
  for (const x of [20, 46, 72]) {
    const ring = (from, wide, name) => draw(inside, face([...across(mouth.slice(1, -1), -HOUSE + from), ...across(mouth.slice(1, -1), -HOUSE + from + wide).reverse()]), name);
    ring(x - 7, 7, "in-shade");
    ring(x, 5, "in-rib");
  }
  paint(whole, "in-top");
  paint(whole, "in-foot");
  const floor = face([[-HOUSE, -FRAME, DECK], [HOUSE, -FRAME, DECK], [HOUSE, FRAME, DECK], [-HOUSE, FRAME, DECK]]);
  paint(floor, "in-floor");
  let d = "";
  for (let x = -HOUSE + 14; x < HOUSE; x += SLAT) d += line([[x, -HALF, DECK], [x, HALF, DECK]]);
  draw(inside, d, "in-slat");
  draw(inside, line([[-HOUSE, 9 - HALF, DECK], [HOUSE, 9 - HALF, DECK]]) + line([[-HOUSE, -FRAME + JAMB, DECK], [HOUSE, -FRAME + JAMB, DECK]]), "in-slat");
  paint(whole, "in-glow").setAttribute("class", "in-glow");
  // the thickness of the front edge
  const lip = mouth.slice(1, -1);
  draw(inside, face([...across(lip, -HOUSE), ...across(lip, -HOUSE + 7).reverse()]), "in-lip");

  // and the light that falls out onto the belt
  deep("in-spill", 0, -150, true, [[0, "hot", 0.5], [0.4, "hot", 0.14], [1, "hot", 0]]);
  make("path", { class: "in-spill", fill: "url(#in-spill)", d: face([[-HOUSE, -HALF, DECK], [-HOUSE, HALF, DECK], [-HOUSE - 150, HALF, DECK], [-HOUSE - 150, -HALF, DECK]]) }, parent);
}
