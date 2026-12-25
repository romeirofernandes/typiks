// The same camera as anatomycn's iso-kit (45° round, 30° up), in plain canvas paths.
// x runs down the belt, y across it toward you, z up. One unit is one pixel before the scene is scaled.
export const X = [0.894, 0.447];
export const Y = [-0.894, 0.447];
export const Z = -1.095;

export const at = (x, y, z) => [x * X[0] + y * Y[0], x * X[1] + y * Y[1] + z * Z];

export function shape(points, closed = true) {
  const path = new Path2D();
  points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  if (closed) path.closePath();
  return path;
}
export const face = (points) => shape(points.map((p) => at(...p)));
export const line = (points) => shape(points.map((p) => at(...p)), false);

const hex = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
export function mix(a, b, t) {
  const [from, to] = [hex(a), hex(b)];
  return `rgb(${from.map((v, i) => Math.round(v + (to[i] - v) * t)).join(" ")})`;
}

function ring(x, y, w, d, r, steps = 6) {
  const out = [];
  for (const [cx, cy, start] of [[x + w - r, y + r, -90], [x + w - r, y + d - r, 0], [x + r, y + d - r, 90], [x + r, y + r, 180]]) {
    for (let i = 0; i <= steps; i++) {
      const a = ((start + (90 * i) / steps) * Math.PI) / 180;
      out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return out;
}

/**
 * A rounded block, optionally narrower at the top like a keycap.
 * `tones` is [top, the side facing left, the side facing right]. Returns [path, fill] pairs plus its edges.
 */
export function block({ x, y, w, d, r, z0, z1, taper = 0 }, tones) {
  const low = ring(x, y, w, d, r);
  const high = ring(x + taper, y + taper, w - 2 * taper, d - 2 * taper, Math.max(1, r - taper * 0.3));
  const n = low.length;
  const fills = [];
  const base = [];
  const lip = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [dx, dy] = [low[j][0] - low[i][0], low[j][1] - low[i][1]];
    const length = Math.hypot(dx, dy);
    if (length < 1e-6) continue;
    const [nx, ny] = [dy / length, -dx / length];
    if (nx + ny <= 1e-6) continue;
    const quad = face([[...low[i], z0], [...low[j], z0], [...high[j], z1], [...high[i], z1]]);
    fills.push([quad, mix(tones[1], tones[2], Math.min(1, Math.max(0, (nx - ny + 1) / 2)))]);
    if (!base.length) { base.push([...low[i], z0]); lip.push([...high[i], z1]); }
    base.push([...low[j], z0]);
    lip.push([...high[j], z1]);
  }
  const top = face(high.map((p) => [...p, z1]));
  fills.push([top, tones[0]]);
  const edges = new Path2D(top);
  edges.addPath(line([lip[0], ...base, lip.at(-1)]));
  return { fills, edges, top };
}

export function paint(ctx, { fills, edges }, stroke, width) {
  for (const [path, fill] of fills) {
    ctx.fillStyle = fill;
    ctx.fill(path);
    // same-colour hairline, so neighbouring facets never show a seam
    ctx.strokeStyle = fill;
    ctx.lineWidth = 0.5;
    ctx.stroke(path);
  }
  if (!stroke) return;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke(edges);
}
