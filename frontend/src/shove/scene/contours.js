import { Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from "three";
import { approach, clamp } from "./motion";

// The map lines that spread out behind the fight, your lime against their red.
const vertexShader = "void main() { gl_Position = vec4(position.xy * 2.0, 1.0, 1.0); }";
const fragmentShader = /* glsl */ `
uniform vec2 size, heart, axis;
uniform float unit, dpr, phase, drift, beat, lean, blast, words;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  vec2 p = gl_FragCoord.xy;
  vec2 off = (p - heart) / unit;
  float along = dot(off, axis);
  float d = length(off * vec2(1.0, 1.25));
  float toward = along / max(d, 60.0) * clamp(lean, -1.0, 1.0);

  // hills that slowly change shape, on a slope that keeps sliding away from the fight
  vec2 q = off / 250.0;
  float land = noise(q + vec2(drift, 7.0)) * 4.2 + noise(q * 2.1 + vec2(3.0, -drift * 1.4)) * 1.9;
  float front = (d - blast * 1150.0) / 110.0;
  float hit = step(0.0, blast) * exp(-front * front) * exp(-blast * 1.1);
  float height = land + d * 0.0105 * (1.0 - toward * 0.32) - phase / 6.2831853 + hit * 1.6;

  // one line at every whole height, and every fourth one is drawn heavier
  float index = floor(height + 0.5);
  float away = abs(height - index) / max(fwidth(height), 1e-4) / dpr;
  float heavy = 1.0 - step(0.5, mod(index, 4.0));
  float line = 1.0 - smoothstep(0.0, 1.0, away - mix(0.35, 0.8, heavy));

  float near = exp(-d / 420.0);
  float v = line * (mix(0.2, 0.52, heavy) + near * (0.22 + beat * 0.22) + toward * 0.12 + hit * 0.6);
  v *= mix(1.0, 0.22 + 0.78 * smoothstep(0.29, 0.57, p.x / size.x), words);

  float reach = 0.62 * length(size) / unit;
  float mine = 1.0 - smoothstep(-70.0, 70.0, along - lean * reach);
  vec3 hue = mix(vec3(236.0, 78.0, 42.0), vec3(196.0, 216.0, 76.0), mine) / 255.0;
  hue = mix(mix(vec3(0.58, 0.6, 0.68), hue, 0.45), hue, heavy);
  vec3 ink = vec3(16.0, 17.0, 20.0) / 255.0;
  // and a breath of colour in the air around them
  gl_FragColor = vec4(mix(ink, hue, clamp(v, 0.0, 0.95)) + hue * near * (0.035 + beat * 0.03) + (hash(p) - 0.5) / 255.0, 1.0);
}`;

const [here, there] = [new Vector3(), new Vector3()];

/** `update` takes who is ahead (`lean`: 1 all yours, -1 all theirs) and where on the desk the lines start. */
export function makeContours() {
  const uniforms = {
    size: { value: new Vector2() }, heart: { value: new Vector2() }, axis: { value: new Vector2(1, 0) },
    unit: { value: 1 }, phase: { value: 2 }, beat: { value: 0 }, lean: { value: 0 }, blast: { value: -1 }, words: { value: 0 },
    dpr: { value: 1 }, drift: { value: 0 },
  };
  const mesh = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  let x = null;

  const update = (camera, { w, h, t, dt, still, dpr }, { from, lean, rate = 3, push = 0, racing, blast = -1, words }) => {
    const u = uniforms;
    x = still || x === null ? from : approach(x, from, 6, dt);
    u.lean.value = still ? lean : approach(u.lean.value, lean, rate, dt);
    // in time with the bouncing; every key you land shoves the lines further out
    const beat = still ? 0 : (0.5 + 0.5 * Math.sin(t * 5.2)) ** 3;
    if (!still) u.phase.value = (u.phase.value + dt * (racing ? 6 + push * 9 : 1.4 + beat * 5)) % (Math.PI * 8); // four lines, so the heavy lines stay heavy when it wraps
    if (!still) u.drift.value += dt * 0.035;
    u.beat.value = racing ? 0.6 : beat;
    u.blast.value = still ? -1 : blast;
    u.words.value = words ? 1 : 0;

    u.dpr.value = dpr;
    u.size.value.set(w, h).multiplyScalar(dpr);
    u.unit.value = clamp(h / 900, 0.75, 1.5) * dpr;
    here.set(x, 1.9, 0).project(camera);
    there.set(x + 1, 1.9, 0).project(camera);
    u.heart.value.set((here.x * 0.5 + 0.5) * w * dpr, (here.y * 0.5 + 0.5) * h * dpr);
    u.axis.value.set((there.x - here.x) * w, (there.y - here.y) * h).normalize();
  };
  return { mesh, update };
}
