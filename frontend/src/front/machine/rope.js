// The curve the words hang on: in from the left edge, round a loop, and down onto the belt.
function bezier(out, [a, b, c, d], steps = 48) {
  for (let i = out.length ? 1 : 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    out.push([0, 1].map((n) => k[0] * a[n] + k[1] * b[n] + k[2] * c[n] + k[3] * d[n]));
  }
}

/** `loop` is {x, y, r}, `dip` the low point after it, `belt` where the rope lands, `end` where it is out of sight. */
export function rope({ loop: { x, y, r }, dip, belt, end }) {
  const points = [];
  const k = r * 0.552;
  const slope = [0.894, 0.447];
  const run = Math.hypot(belt[0] - dip[0], belt[1] - dip[1]);
  bezier(points, [[-140, y + r * 1.5], [x - r * 0.4, y + r * 1.75], [x + r, y + r * 1.1], [x + r, y]]);
  bezier(points, [[x + r, y], [x + r, y - k], [x + k, y - r], [x, y - r]]);
  bezier(points, [[x, y - r], [x - k, y - r], [x - r, y - k], [x - r, y]]);
  bezier(points, [[x - r, y], [x - r, y + (dip[1] - y) * 0.6], [dip[0] - (dip[0] - x + r) * 0.55, dip[1]], dip]);
  bezier(points, [dip, [dip[0] + run * 0.36, dip[1]], [belt[0] - slope[0] * run * 0.42, belt[1] - slope[1] * run * 0.42], belt]);
  bezier(points, [belt, belt, end, end]);

  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const total = lengths.at(-1);
  return {
    total,
    /** [x, y, angle] at a distance along the rope */
    at(s) {
      let low = 1;
      let high = points.length - 1;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (lengths[middle] < s) low = middle + 1;
        else high = middle;
      }
      const [a, b] = [points[low - 1], points[low]];
      const span = lengths[low] - lengths[low - 1] || 1;
      const t = (s - lengths[low - 1]) / span;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])];
    },
  };
}
