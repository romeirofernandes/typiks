// The camera: a parallel view from above, turned so the belt climbs from bottom left to top right.
// x runs along the belt to the right, y across it toward you, z up.
const TURN = (-27 * Math.PI) / 180;
const LIFT = (46 * Math.PI) / 180;
export const X = [Math.cos(TURN), Math.sin(TURN) * Math.sin(LIFT)];
export const Y = [-Math.sin(TURN), Math.cos(TURN) * Math.sin(LIFT)];
export const Z = -Math.cos(LIFT);
/** toward the eye, as x, y, z */
const EYE = [Math.sin(TURN) * Math.cos(LIFT), Math.cos(TURN) * Math.cos(LIFT), Math.sin(LIFT)];
export const faces = (nx, ny, nz) => nx * EYE[0] + ny * EYE[1] + nz * EYE[2] > 1e-4;

export const at = (x, y, z) => [x * X[0] + y * Y[0], x * X[1] + y * Y[1] + z * Z];
const n = (v) => Math.round(v * 100) / 100;
export const line = (points) => `M${points.map((p) => at(...p).map(n).join(" ")).join("L")}`;
export const face = (points) => `${line(points)}Z`;
/** lays flat art, like letters, on a level surface */
export const flat = (x, y, z) => `matrix(${[...X, ...Y, ...at(x, y, z)].map((v) => v.toFixed(4)).join(" ")})`;
/** stands it on a wall that faces you */
export const upright = (x, y, z) => `matrix(${[...X, 0, -Z, ...at(x, y, z)].map((v) => v.toFixed(4)).join(" ")})`;

export function ring(x, y, w, d, r, steps = 7) {
  const out = [];
  for (const [cx, cy, start] of [[x + w - r, y + r, -90], [x + w - r, y + d - r, 0], [x + r, y + d - r, 90], [x + r, y + r, 180]]) {
    for (let i = 0; i <= steps; i++) {
      const a = ((start + (90 * i) / steps) * Math.PI) / 180;
      out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return out;
}

/** A rounded block, narrower at the top by `taper` if it is a key. Returns its paths: sides in four shades, top, outline. */
export function block({ x, y, w, d, r, z0, z1, taper = 0 }) {
  const low = ring(x, y, w, d, r);
  const high = ring(x + taper, y + taper, w - 2 * taper, d - 2 * taper, Math.max(1, r - taper * 0.2));
  const sides = ["", "", "", ""];
  const seen = [];
  low.forEach((a, i) => {
    const j = (i + 1) % low.length;
    const b = low[j];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 1e-6) return;
    const [nx, ny] = [(b[1] - a[1]) / length, (a[0] - b[0]) / length];
    if (!faces(nx, ny, 0)) return;
    // 0 faces along the belt, 3 faces you
    const shade = Math.min(3, Math.max(0, Math.round(((Math.atan2(ny, Math.abs(nx)) * 180) / Math.PI / 90) * 3)));
    sides[shade] += face([[...a, z0], [...b, z0], [...high[j], z1], [...high[i], z1]]);
    if (!seen.length) seen.push(i);
    seen.push(j);
  });
  return {
    sides,
    top: face(high.map((p) => [...p, z1])),
    outline: line([[...high[seen[0]], z1], ...seen.map((i) => [...low[i], z0]), [...high[seen.at(-1)], z1]]),
  };
}
