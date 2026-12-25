import { block, face, faces, flat, line, ring, upright } from "./iso";

const NS = "http://www.w3.org/2000/svg";
export const DECK = 18; // the belt's own height above its frame
export const HOUSE = 90; // half the machine, along the belt
export const KEY = 78;
export const SPACE_KEY = 176;
export const GAP = 12;
export const SLAT = 26;
const HALF = 71; // half the belt, across
const FRAME = 92; // half the frame
const FLOOR = -140;
const THICK = 36;
const WALL = 84;
const RISE = 40;
const JAMB = 13;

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

/** The frame, its legs and the belt, from one end of the page to the other. Returns the two moving sets of slats. */
export function drawBelt(parent, from, to) {
  const pitch = 208;
  for (let x = Math.ceil((from - 104) / pitch) * pitch + 104; x < to + 60; x += pitch) {
    for (const y of [-FRAME + 20, FRAME - 20]) {
      solid(parent, { x: x - 19, y: y - 19, w: 38, d: 38, r: 18.9, z0: FLOOR, z1: FLOOR + 9 }, "l3");
      solid(parent, { x: x - 11, y: y - 11, w: 22, d: 22, r: 10.9, z0: FLOOR + 9, z1: -THICK }, "l3");
    }
  }
  const end = { x: from - 40, w: to - from + 80, r: 2 };
  solid(parent, { ...end, y: -FRAME, d: FRAME * 2, z0: -THICK, z1: 0 }, "l1");
  // roller ends along the side
  let rollers = "";
  let pins = "";
  for (let x = Math.ceil(from / 52) * 52; x < to + 20; x += 52) {
    const circle = (radius) => face(Array.from({ length: 20 }, (_, i) => [x + radius * Math.cos((i * Math.PI) / 10), FRAME, -THICK / 2 + radius * Math.sin((i * Math.PI) / 10)]));
    rollers += circle(9.5);
    pins += circle(2.8);
  }
  draw(parent, rollers, "roller");
  draw(parent, pins, "l3");
  solid(parent, { ...end, y: -HALF, d: HALF * 2, z0: 0, z1: DECK }, "l2");

  const slats = (a, b) => {
    let d = "";
    for (let x = a; x < b; x += SLAT) d += line([[x, -HALF, DECK], [x, HALF, DECK]]);
    return draw(make("g", {}, parent), d, "l4").parentNode;
  };
  const moving = [slats(-Math.ceil((40 - from) / SLAT) * SLAT, SLAT), slats(0, to + 60)];
  draw(parent, line([[from - 40, HALF - 7, DECK], [to + 40, HALF - 7, DECK]]) + line([[from - 40, 7 - HALF, DECK], [to + 40, 7 - HALF, DECK]]), "l4");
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

/** The arch over the belt: the scanner from anatomycn with everything it can live without taken off. */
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

  let last = 0;
  const strips = ["", "", "", "", "", ""];
  outer.slice(1).forEach((b, i) => {
    const a = outer[i];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ny, nz] = [(b[1] - a[1]) / length, (a[0] - b[0]) / length];
    if (!faces(0, ny, nz)) return;
    last = i + 1;
    const tone = Math.min(5, Math.floor(Math.max(0, nz) * 6));
    strips[tone] += face([[-HOUSE, ...a], [-HOUSE, ...b], [HOUSE, ...b], [HOUSE, ...a]]);
  });
  strips.forEach((d, i) => d && draw(parent, d, `roof r${i}`));
  draw(parent, face([[-HOUSE, FRAME, 0], [HOUSE, FRAME, 0], [HOUSE, FRAME, WALL], [-HOUSE, FRAME, WALL]]), "wall");

  // two ribs, standing a little proud of the roof
  const visible = outer.slice(0, last + 1);
  for (const x of [-HOUSE + 24, HOUSE - 42]) {
    const [a, b] = [across(visible, x), across(visible, x + 18)];
    draw(parent, face([...a, ...b.reverse()]), "rib");
  }
  // the open end, where the keys come out
  const front = face(across([[FRAME, 0], ...outer, [-FRAME, 0]], -HOUSE));
  draw(parent, front + face(across(mouth, -HOUSE)), "frame");
  draw(parent, face(across(mouth, -HOUSE)), "mouth");
  draw(parent, face(across(mouth, -HOUSE)), "light");
  draw(parent, line([[-HOUSE, FRAME, WALL], [HOUSE, FRAME, WALL]]), "l3");
  draw(parent, line([[-HOUSE, FRAME, 0], [HOUSE, FRAME, 0], ...across(visible, HOUSE), [-HOUSE, ...outer[last]]]), "l1");
  draw(parent, front + face(across(mouth, -HOUSE)), "l1");

  const panel = make("g", { transform: upright(2, FRAME, 43), class: "panel" }, parent);
  make("rect", { x: -64, y: -21, width: 128, height: 42, rx: 9 }, panel);

  // what the open end lets you see: the hole, and everything in front of it
  const sight = make("clipPath", { id: "front-sight" }, parent);
  mouth.forEach((a, i) => {
    const b = mouth[(i + 1) % mouth.length];
    draw(sight, face([[-HOUSE, ...a], [-HOUSE, ...b], [-4000, ...b], [-4000, ...a]]));
  });
  draw(sight, face(across(mouth, -HOUSE)));
  return { reading: make("text", { y: 8.5, "text-anchor": "middle" }, panel) };
}
