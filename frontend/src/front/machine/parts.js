import { boxAt, clamp, lift, relief, rgb, smooth } from "./relief";

export const INK = "#101114";
export const LIME = "#d9e96e";
export const LANE = 122; // the moving part of the belt, across
export const RAIL = 24;
export const KEY = 78;
export const SPACE_KEY = 172;
export const GAP = 10;
export const TAPE = 86;
export const HOUSE_H = 306;
const FACE = '"Rubik Variable", sans-serif';
const RIB = 27; // one chevron of the belt
const RAIL_TILE = 132;

const put = (out, [r, g, b], gloss, alpha = 1) => { out[0] = r; out[1] = g; out[2] = b; out[3] = gloss; out[4] = alpha; };
const PLASTIC = { bone: rgb("#ece8dc"), lime: rgb("#d3e462") };

function bakeKey(width, color, scale) {
  const wide = width > KEY;
  const base = PLASTIC[color];
  const [tw, th] = [width - 23, KEY - 24];
  const part = relief({
    w: width, h: KEY, scale, soften: 1.5, grain: 0.022,
    at(x, y, out) {
      const outside = boxAt(x, y, width, KEY, 12);
      // the top sits a little toward the back, the way a real cap leans
      const top = boxAt(x, y + 3.5, tw, th, 13);
      const up = clamp(-outside / (-outside + Math.max(top, 0) + 1e-4));
      const across = clamp(Math.abs(x) / (tw / 2));
      const along = clamp(Math.abs(y + 3.5) / (th / 2));
      // letters get a dish for the finger, the space bar bows out for the thumb
      const bowl = top < 0 ? (wide ? 3.4 * (1 - along * along) : -5.2 * (1 - across * across) * (1 - along ** 4 * 0.5)) : 0;
      const shade = 0.8 + 0.2 * smooth(up * 1.3);
      put(out, [base[0] * shade, base[1] * shade, base[2] * shade], 0.42, clamp(0.5 - outside * scale));
      return 13 * smooth(up * 1.02) + bowl * smooth(-top / 7);
    },
  });
  return lift(part, scale, 26, [[7, 12, 16, 0.5], [2, 4, 5, 0.55]]);
}

const bolt = (x, y, r) => {
  const d = Math.hypot(x, y);
  if (d > r + 2) return null;
  const hex = Math.max(Math.abs(x), Math.abs(x) * 0.5 + Math.abs(y) * 0.866) - r * 0.46;
  return { h: 3.2 * smooth((r - d) / 2.4) - 4 * smooth((-hex + 0.6) / 1.4), dark: hex < 0, on: d < r };
};

function bakeHouse(width, scale) {
  const inner = width - 52;
  const body = rgb("#4a4c57");
  const knobX = width / 2 - 62;
  const hasKnob = width > 240;
  const ventRight = hasKnob ? knobX - 42 : inner / 2;
  const part = relief({
    w: width, h: HOUSE_H, scale, soften: 0.9, grain: 0.05,
    at(x, y, out) {
      const edge = boxAt(x, y, width, HOUSE_H, 30);
      let height = 15 * smooth(-edge / 11);
      let color = body;
      let gloss = 0.3;
      // a raised plate in the middle, with a fine seam round it
      const plate = boxAt(x, y, width - 14, HOUSE_H - 14, 24);
      height -= 1.6 * smooth(1 - Math.abs(plate) / 1.3);
      // the two dark windows
      for (const [wy, wh, r] of [[-91, 54, 11], [0, 92, 13]]) {
        const hole = boxAt(x, y - wy, inner, wh, r);
        height += 2.4 * smooth(1 - Math.abs(hole - 4) / 4) - 7 * smooth(-hole / 3);
        if (hole < 0) { color = [9, 10, 12]; gloss = 0; }
      }
      // slots to let the heat out
      if (y > 60 && y < 122 && x > -inner / 2 && x < ventRight) {
        const pitch = 15;
        const count = Math.floor((ventRight + inner / 2) / pitch);
        const n = Math.floor((x + inner / 2) / pitch);
        const slot = n < count ? boxAt(x + inner / 2 - (n + 0.5) * pitch, y - 91, 6.5, 44, 3.2) : 9;
        height -= 6 * smooth((0.8 - slot) / 2.2);
        if (slot < 0) { color = [17, 18, 21]; gloss = 0; }
      }
      if (hasKnob) {
        const [kx, ky] = [x - knobX, y - 91];
        const d = Math.hypot(kx, ky);
        const grip = 25 + 0.9 * Math.cos(Math.atan2(ky, kx) * 22);
        height += 10 * smooth((grip - d) / 3.4) - 3 * smooth((19 - d) / 2.4) - 2 * smooth(1 - Math.abs(d - 30) / 1.6);
        if (d < grip) color = [38, 39, 46];
        const mark = boxAt(kx * 0.78 + ky * 0.62, ky * 0.78 - kx * 0.62 + 12, 3.4, 13, 1.6);
        if (mark < 0) color = PLASTIC.lime;
      }
      const screw = bolt(Math.abs(x) - width / 2 + 19, Math.abs(y) - HOUSE_H / 2 + 19, 6.5);
      if (screw) {
        height += screw.h;
        if (screw.on) { color = screw.dark ? [20, 21, 24] : [132, 135, 146]; gloss = 0.8; }
      }
      put(out, color, gloss, clamp(0.5 - edge * scale));
      return height;
    },
  });
  return lift(part, scale, 60, [[14, 26, 44, 0.6], [4, 7, 9, 0.6]]);
}

function bakeRail(scale) {
  const metal = rgb("#6d707c");
  return relief({
    w: RAIL_TILE, h: RAIL, scale, grain: 0.07,
    at(x, y, out) {
      const edge = RAIL / 2 - Math.abs(y);
      let height = 5 * smooth(edge / 3.5) - 5 * smooth((4.2 - Math.abs(y)) / 1.8);
      let color = Math.abs(y) < 3.4 ? [38, 39, 45] : metal;
      const screw = bolt(x, y, 7);
      if (screw?.on) {
        height = 5 + screw.h;
        color = screw.dark ? [20, 21, 24] : [150, 153, 164];
      }
      put(out, color, 0.55);
      return height;
    },
  });
}

function bakeFoot(scale) {
  const metal = rgb("#3f414b");
  return lift(relief({
    w: 92, h: 48, scale, soften: 0.6, grain: 0.05,
    at(x, y, out) {
      const edge = boxAt(x, y, 92, 48, 11);
      const screw = bolt(Math.abs(x) - 28, y + (y > 0 ? -9 : 9), 6.5);
      put(out, screw?.on ? (screw.dark ? [20, 21, 24] : [132, 135, 146]) : metal, 0.4, clamp(0.5 - edge * scale));
      return 6 * smooth(-edge / 5) + (screw?.h ?? 0);
    },
  }), scale, 20, [[5, 9, 12, 0.5]]);
}

function bakeRubber(scale) {
  return relief({
    w: RIB, h: LANE, scale, grain: 0.1,
    at(x, y, out) {
      // chevrons that point the way it runs
      const lean = (((x - Math.abs(y) * 0.42) % RIB) + RIB * 1.5) % RIB - RIB / 2;
      const spine = smooth((5 - Math.abs(lean)) / 2.6) * smooth((LANE / 2 - 9 - Math.abs(y)) / 3) * smooth((Math.abs(y) - 3) / 2);
      put(out, [41, 42, 49], 0.16);
      return 2.7 * spine;
    },
  });
}

/** Every part at one size. Bake again when the size changes. */
export function bakeParts(scale, houseWidth) {
  const blank = { bone: bakeKey(KEY, "bone", scale), space: bakeKey(SPACE_KEY, "lime", scale) };
  const keys = new Map();
  const house = bakeHouse(houseWidth, scale);
  const rail = bakeRail(scale);
  const rubber = bakeRubber(scale);
  const foot = bakeFoot(scale);
  const stamp = (ctx, sprite, x, y) => ctx.drawImage(sprite, x, y, sprite.width / scale, sprite.height / scale);

  const keyFor = (char) => {
    if (char === " ") return blank.space;
    if (keys.has(char)) return keys.get(char);
    const canvas = document.createElement("canvas");
    canvas.width = blank.bone.width;
    canvas.height = blank.bone.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(blank.bone, 0, 0);
    ctx.scale(scale, scale);
    ctx.font = `500 31px ${FACE}`;
    ctx.textAlign = "center";
    ctx.fillStyle = "#1b1c20";
    ctx.fillText(char === "•" ? "" : char.toUpperCase(), canvas.width / scale / 2, canvas.height / scale / 2 + 7.5);
    keys.set(char, canvas);
    return canvas;
  };

  return {
    forgetLetters: () => keys.clear(),
    key(ctx, char, left) {
      stamp(ctx, keyFor(char), left - 26, -KEY / 2 - 26);
    },
    /** rails and belt from `from` to `to`, parted at `split`, where the left half has run `out` and the right `into` */
    track(ctx, from, to, split, out, into) {
      const outer = LANE / 2 + RAIL;
      ctx.save();
      ctx.shadowColor = "rgb(0 0 0 / 0.55)";
      ctx.shadowBlur = 40 * scale;
      ctx.shadowOffsetX = 8 * scale;
      ctx.shadowOffsetY = 20 * scale;
      ctx.fillStyle = "#17181c";
      ctx.fillRect(from - 60, -outer, to - from + 120, outer * 2);
      ctx.restore();
      for (let x = Math.ceil(from / 396) * 396 - 198; x < to + 60; x += 396) {
        for (const y of [-outer, outer]) stamp(ctx, foot, x - 66, y - 44);
      }
      for (const [a, b, run] of [[from, split, out], [split, to, into]]) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(a, -LANE / 2, b - a, LANE);
        ctx.clip();
        for (let x = a - RIB - (((run + a) % RIB) + RIB) % RIB + RIB; x < b; x += RIB) ctx.drawImage(rubber, x, -LANE / 2, RIB + 0.4, LANE);
        ctx.restore();
      }
      const shade = ctx.createLinearGradient(0, -LANE / 2, 0, LANE / 2);
      shade.addColorStop(0, "rgb(0 0 0 / 0.72)");
      shade.addColorStop(0.17, "rgb(0 0 0 / 0.12)");
      shade.addColorStop(0.92, "rgb(0 0 0 / 0.05)");
      shade.addColorStop(1, "rgb(0 0 0 / 0.4)");
      ctx.fillStyle = shade;
      ctx.fillRect(from, -LANE / 2, to - from, LANE);
      for (let x = Math.floor(from / RAIL_TILE) * RAIL_TILE; x < to; x += RAIL_TILE) {
        for (const y of [-outer, LANE / 2]) ctx.drawImage(rail, x, y, RAIL_TILE + 0.4, RAIL);
      }
    },
    house(ctx, { power, flash, reading, wrong, letter, letterAge }) {
      const half = houseWidth / 2;
      const inner = houseWidth - 52;
      stamp(ctx, house, -half - 60, -HOUSE_H / 2 - 60);

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-inner / 2, -46, inner, 92, 13);
      ctx.clip();
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, inner * 0.62);
      glow.addColorStop(0, `rgb(217 233 110 / ${0.1 + power * 0.2 + flash * 0.42})`);
      glow.addColorStop(1, "rgb(217 233 110 / 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(-half, -60, houseWidth, 120);
      if (letter && letterAge < 1) {
        ctx.globalAlpha = 1 - letterAge ** 2;
        ctx.fillStyle = "#f4ffb0";
        ctx.shadowColor = LIME;
        ctx.shadowBlur = 22 * scale;
        ctx.font = `600 ${58 + 8 * (1 - letterAge)}px ${FACE}`;
        ctx.textAlign = "center";
        if (letter === " ") ctx.fillRect(-26, 12, 52, 7);
        else ctx.fillText(letter === "•" ? "" : letter.toUpperCase(), inner * 0.16 - inner * 0.32 * letterAge, 20);
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
      }
      // the glass
      const glass = ctx.createLinearGradient(-inner / 2, -46, inner / 6, 60);
      glass.addColorStop(0, "rgb(255 255 255 / 0.13)");
      glass.addColorStop(0.42, "rgb(255 255 255 / 0.035)");
      glass.addColorStop(0.43, "rgb(255 255 255 / 0)");
      ctx.fillStyle = glass;
      ctx.fillRect(-half, -60, houseWidth, 120);
      ctx.restore();

      ctx.textAlign = "center";
      ctx.font = `500 ${inner < 180 ? 25 : 32}px ${FACE}`;
      ctx.fillStyle = wrong ? "#ff6a4d" : LIME;
      ctx.globalAlpha = wrong ? 1 : 0.32 + 0.68 * power;
      ctx.fillText(reading, 0, inner < 180 ? -82 : -79.5);
      // a strip of light over each opening
      for (const x of [-half + 11, half - 11]) {
        ctx.beginPath();
        ctx.roundRect(x - 2.5, -40, 5, 80, 2.5);
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#1c1d17";
        ctx.fill();
        ctx.globalAlpha = wrong && x > 0 ? 1 : power * (0.6 + 0.4 * flash);
        ctx.fillStyle = wrong && x > 0 ? "#ff5a3c" : LIME;
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 16 * scale;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      ctx.globalAlpha = 1;
    },
  };
}
