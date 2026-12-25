import { BufferAttribute, BufferGeometry, CanvasTexture, SRGBColorSpace, Vector3 } from "three";

const CORNER = 14;
const SIDE = 6;
/** Rounded rectangle, counter-clockwise, always the same number of points so rings can be joined. */
function ringPoints(w, h, r) {
  const points = [];
  const radius = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4);
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  corners.forEach(([sx, sy], c) => {
    const [cx, cy] = [sx * (w / 2 - radius), sy * (h / 2 - radius)];
    for (let i = 0; i <= CORNER; i += 1) {
      const a = ((c + i / CORNER) * Math.PI) / 2;
      points.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
    }
    const [nx, ny] = corners[(c + 1) % 4];
    const a = ((c + 1) * Math.PI) / 2;
    const from = points.at(-1);
    const to = [nx * (w / 2 - radius) + Math.cos(a) * radius, ny * (h / 2 - radius) + Math.sin(a) * radius];
    for (let i = 1; i < SIDE; i += 1) points.push([from[0] + ((to[0] - from[0]) * i) / SIDE, from[1] + ((to[1] - from[1]) * i) / SIDE]);
  });
  return points;
}

/**
 * Skin a stack of rounded rectangles along z: `[{ z, w, h, r, y? }]`, back to front, both ends closed.
 * Shared vertices, so the shading is smooth; put two rings close together for a crisp edge.
 */
export function loft(rings, { dome = 0 } = {}) {
  const position = [];
  const index = [];
  const n = 4 * (CORNER + SIDE);
  rings.forEach(({ z, w, h, r, y = 0 }) => ringPoints(w, h, r).forEach(([px, py]) => position.push(px, py + y, z)));
  for (let k = 0; k < rings.length - 1; k += 1) {
    for (let i = 0; i < n; i += 1) {
      const [a, b] = [k * n + i, k * n + ((i + 1) % n)];
      index.push(a, b, b + n, a, b + n, a + n);
    }
  }
  const cap = (ring, base, flip, bulge) => {
    // a few inner rings, so a domed end curves instead of coming to a point
    const steps = 8;
    let prev = base;
    for (let s = 1; s <= steps; s += 1) {
      const k = 1 - s / steps;
      const z = ring.z + bulge * (1 - k * k);
      const start = position.length / 3;
      if (s === steps) {
        position.push(0, ring.y ?? 0, z);
        for (let i = 0; i < n; i += 1) {
          const [a, b] = [prev + i, prev + ((i + 1) % n)];
          index.push(...(flip ? [b, a, start] : [a, b, start]));
        }
      } else {
        ringPoints(ring.w * k, ring.h * k, ring.r * k).forEach(([px, py]) => position.push(px, py + (ring.y ?? 0), z));
        for (let i = 0; i < n; i += 1) {
          const [a, b, c, d] = [prev + i, prev + ((i + 1) % n), start + ((i + 1) % n), start + i];
          index.push(...(flip ? [b, a, d, b, d, c] : [a, b, c, a, c, d]));
        }
        prev = start;
      }
    }
  };
  cap(rings[0], 0, true, 0);
  cap(rings.at(-1), (rings.length - 1) * n, false, dome);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Rings for a quarter-round edge of radius `e`, going forward (`+1`) into a flat front or coming out of a flat back. */
export function edge({ z, w, h, r, y }, e, forward = 1, steps = 7) {
  const rings = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = ((forward > 0 ? i : steps - i) / steps) * (Math.PI / 2);
    const inset = (1 - Math.cos(a)) * e;
    rings.push({ z: z - forward * (1 - Math.sin(a)) * e, w: w - inset * 2, h: h - inset * 2, r: Math.max(0.01, r - inset), y });
  }
  // hold the flat face flat
  const face = forward > 0 ? rings.at(-1) : rings[0];
  const held = { ...face, w: face.w - 0.02, h: face.h - 0.02, r: Math.max(0.01, face.r - 0.01) };
  if (forward > 0) rings.push(held);
  else rings.unshift(held);
  return rings;
}

/** A round-ended tube along `curve` whose thickness is `radius(t)`. */
export function taper(curve, radius, { along = 28, around = 16 } = {}) {
  const position = [];
  const index = [];
  const frames = curve.computeFrenetFrames(along);
  const p = new Vector3();
  for (let i = 0; i <= along; i += 1) {
    curve.getPointAt(i / along, p);
    for (let j = 0; j < around; j += 1) {
      const a = (j / around) * Math.PI * 2;
      const [c, s, k] = [Math.cos(a), Math.sin(a), radius(i / along)];
      const [n, b] = [frames.normals[i], frames.binormals[i]];
      position.push(p.x + (n.x * c + b.x * s) * k, p.y + (n.y * c + b.y * s) * k, p.z + (n.z * c + b.z * s) * k);
    }
  }
  for (let i = 0; i < along; i += 1) {
    for (let j = 0; j < around; j += 1) {
      const [a, b] = [i * around + j, i * around + ((j + 1) % around)];
      index.push(a, b, b + around, a, b + around, a + around);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Good enough near the surface, which is all the mesher looks at. */
export const egg = (x, y, z, a, b, c) => {
  const k = Math.hypot(x / a, y / b, z / c);
  const g = Math.hypot(x / (a * a), y / (b * b), z / (c * c));
  return g < 1e-6 ? -Math.min(a, b, c) : (k * (k - 1)) / g;
};
export const rod = (x, y, z, [ax, ay, az], [bx, by, bz], ra, rb = ra) => {
  const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - (ra + (rb - ra) * t);
};

export function paintTexture(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  draw?.(ctx, w, h);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  texture.userData = { ctx };
  return texture;
}
