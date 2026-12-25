// Lights a height map from the top left, so a few lines of maths come out looking moulded.
const LIGHT = [-0.4, -0.62, 0.68];
const HALF = (() => {
  const h = [LIGHT[0], LIGHT[1], LIGHT[2] + 1];
  const n = Math.hypot(...h);
  return h.map((v) => v / n);
})();

export const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
export const rgb = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));

/** Distance to a rounded box around 0,0. Negative inside. */
export function boxAt(x, y, w, h, r) {
  const dx = Math.abs(x) - w / 2 + r;
  const dy = Math.abs(y) - h / 2 + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

/**
 * Bakes a `w` by `h` part to a canvas. `at(x, y, out)` is asked about every point, measured from the middle:
 * it returns the height there and fills `out` with r, g, b, gloss, alpha.
 */
export function relief({ w, h, scale, soften = 0, grain = 0, at }) {
  const W = Math.max(1, Math.round(w * scale));
  const H = Math.max(1, Math.round(h * scale));
  const [SW, SH] = [W + 2, H + 2];
  let heights = new Float32Array(SW * SH);
  const colors = new Float32Array(SW * SH * 5);
  const out = new Float32Array(5);
  for (let j = 0, i = 0; j < SH; j++) {
    for (let n = 0; n < SW; n++, i++) {
      heights[i] = at((n - 0.5) / scale - w / 2, (j - 0.5) / scale - h / 2, out);
      colors.set(out, i * 5);
    }
  }
  const reach = Math.round(soften * scale);
  if (reach) for (const [step, wide, high] of [[1, SW, SH], [SW, SH, SW]]) {
    const next = new Float32Array(heights.length);
    const across = step === 1 ? SW : 1;
    for (let j = 0; j < high; j++) for (let n = 0; n < wide; n++) {
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += heights[j * across + clamp(n + k, 0, wide - 1) * step];
      next[j * across + n * step] = sum / (2 * reach + 1);
    }
    heights = next;
  }

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let n = 0; n < W; n++) {
    const i = (j + 1) * SW + n + 1;
    const nx = ((heights[i - 1] - heights[i + 1]) * scale) / 2;
    const ny = ((heights[i - SW] - heights[i + SW]) * scale) / 2;
    const length = Math.hypot(nx, ny, 1);
    const lit = Math.max(0, (nx * LIGHT[0] + ny * LIGHT[1] + LIGHT[2]) / length) / LIGHT[2];
    const facing = Math.max(0, (nx * HALF[0] + ny * HALF[1] + HALF[2]) / length);
    const [r, g, b, gloss, alpha] = colors.subarray(i * 5, i * 5 + 5);
    const light = 0.4 + 0.6 * lit + (grain ? (Math.random() - 0.5) * grain : 0);
    const shine = gloss * (Math.pow(facing, 60) * 150 + smooth((-ny / length - 0.12) / 0.3) * 16);
    const o = (j * W + n) * 4;
    image.data[o] = r * light + shine;
    image.data[o + 1] = g * light + shine;
    image.data[o + 2] = b * light + shine;
    image.data[o + 3] = alpha * 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** The same part with soft shadows under it. `pad` is the room left for them on every side. */
export function lift(part, scale, pad, shadows) {
  const canvas = document.createElement("canvas");
  canvas.width = part.width + 2 * pad * scale;
  canvas.height = part.height + 2 * pad * scale;
  const ctx = canvas.getContext("2d");
  for (const [dx, dy, blur, alpha] of shadows) {
    ctx.shadowColor = `rgb(0 0 0 / ${alpha})`;
    ctx.shadowOffsetX = dx * scale;
    ctx.shadowOffsetY = dy * scale;
    ctx.shadowBlur = blur * scale;
    ctx.drawImage(part, pad * scale, pad * scale);
  }
  return canvas;
}
