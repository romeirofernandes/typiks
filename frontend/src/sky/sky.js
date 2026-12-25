// Light written in letters. One shader over the whole page, drawn by the loop of whatever sits on top of it.
// It comes off the bottom of the page; in a race, from both sides. front/number-sky.js adds the number on the landing.
import { ACCENTS } from "@/lib/accents";
import { getPreferences } from "@/lib/player-preferences";

const RAMP = " .-+=xoeasXS08"; // darkest to brightest
const CELL = [10, 18];

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;

export const HEAD = `#version 300 es
precision highp float;
uniform vec2 size, cell;   // of the page and of one letter, in pixels
uniform vec3 belt;         // where the light comes from (x, y) and its scale, in page heights
uniform float time, power, pixel;
uniform float split;       // where the two lights meet, from the left edge (0) to the right (1)
uniform vec3 deep, mid, high; // your colour, from its shadow to its brightest
uniform sampler2D letters;
out vec4 color;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float cloud(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .28 + noise(p * 4.3 + 3.) * .17; }
vec3 tint(float l) {
  vec3 c = mix(vec3(.031, .029, .040), deep, smoothstep(0., .32, l));
  c = mix(c, mid, smoothstep(.22, .72, l));
  return mix(c, high, smoothstep(.68, 1.08, l));
}
// a letter as bright as k, in the cell that f is in. glyph leaves some cells empty
float letter(float k, vec2 f) {
  float count = float(${RAMP.length});
  float index = floor(clamp(k, 0., .999) * count);
  return texture(letters, vec2((index + fract(f.x / cell.x)) / count, fract(f.y / cell.y))).a;
}
float glyph(float k, vec2 at, vec2 f) { return letter(k * step(.17, hash(at + 3.)), f); }`;

export const BELT = `
// how much light there is at p, measured from the top left in page heights
float light(vec2 p) {
  float above = belt.y - (p.x - belt.x) * .3666 - belt.z * 36. - p.y;
  float drift = cloud(vec2(p.x * 2.2 - time * .05, p.y * 1.6 + time * .09));
  float reach = .085 + .20 * smoothstep(.25, .85, drift);
  float side = .55 + .45 * smoothstep(.15, 1., p.x * size.y / size.x);
  float glow = above > 0.
    ? .80 * exp(-pow(above / reach, 1.15)) + .13 * exp(-above * 2.6) * smoothstep(.3, .8, drift)
    : .80 * exp(above * 22.);
  return glow * side * (.80 + .22 * power);
}`;

const FRAGMENT = `${HEAD}${BELT}
void main() {
  vec2 f = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  vec2 at = floor(f / cell);
  // quiet behind the headline and the sign in link
  float hush = smoothstep(.55, 1.25, length((f / size.y - vec2(.20, .27)) / vec2(.46, .25)));
  float link = length((f / size.y - vec2(size.x / size.y - .05, .04)) / vec2(.24, .13));
  float lift = .88 + .2 * power;
  float l = clamp(light(f / size.y), 0., 1.1) * mix(.55, 1., hush) * mix(.62, 1., smoothstep(.2, 1.2, link)) * lift;
  float k = clamp(light((at + .5) * cell / size.y), 0., 1.) * hush * lift * smoothstep(.35, 1., link);
  k *= .72 + .5 * noise(at * vec2(.35, .9));

  float lit = glyph(k, at, f);
  vec3 base = tint(l * .86 + (hash(floor(f / pixel)) - .5) * .055);
  // letters glow where it is dark and cut into the light where it is bright
  vec3 ink = mix(tint(min(1.1, k * .75 + .42)), base * .52, smoothstep(.62, .9, l));
  color = vec4(mix(base, ink, lit * smoothstep(.03, .2, k) * .85) + (hash(f) - .5) * .022, 1.);
}`;

// Two lights pushing against each other. The line between them is where the race is.
const PUSH = `${HEAD}
vec3 ember(float l) {
  vec3 c = mix(vec3(.031, .029, .040), vec3(.24, .085, .04), smoothstep(0., .32, l));
  c = mix(c, vec3(.86, .36, .12), smoothstep(.22, .72, l));
  return mix(c, vec3(1., .78, .50), smoothstep(.68, 1.08, l));
}
void main() {
  vec2 f = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  vec2 at = floor(f / cell);
  vec2 p = (at + .5) * cell / size.y;
  float wide = size.x / size.y;
  float edge = split * wide + (cloud(vec2(p.y * 2.6, time * .22)) - .5) * .22;
  float off = p.x - edge;                       // left of the line is yours
  float side = smoothstep(-.004, .004, off);
  float drift = cloud(vec2((p.x + (side * 2. - 1.) * time * .10) * 2.4, p.y * 2.2 + time * .04));
  float l = .92 * exp(-abs(off) * 5.5) + (.10 + .34 * smoothstep(.35, .85, drift)) * exp(-abs(off) * 1.1);
  // dark where the words are, dimmer behind the names, the clock and the thumb keyboard
  float hush = smoothstep(.07, .30, abs(p.y - belt.y));
  hush *= mix(.3, 1., smoothstep(.10, .24, p.y)) * mix(1., .4, smoothstep(belt.z - .06, belt.z, p.y));
  l *= mix(.10, 1., hush) * (.80 + .25 * power);
  float lit = glyph(l * (.72 + .5 * noise(at * vec2(.35, .9))), at, f);
  vec3 base = mix(tint(l * .55), ember(l * .55), side);
  vec3 ink = mix(tint(min(1.1, l * .8 + .3)), ember(min(1.1, l * .8 + .3)), side);
  color = vec4(mix(base, ink, lit * smoothstep(.03, .2, l) * .9) + (hash(f) - .5) * .022, 1.);
}`;
const LOOKS = { belt: FRAGMENT, push: PUSH };


export class Sky {
  /** Returns null where there is no WebGL2; the page is simply dark then. `look` is one of LOOKS, or a shader of your own. */
  static on(canvas, look = "belt") {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, LOOKS[look] ?? look]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    return new this(canvas, gl, program);
  }

  constructor(canvas, gl, program) {
    this.canvas = canvas;
    this.gl = gl;
    gl.useProgram(program);
    this.at = Object.fromEntries(["size", "cell", "belt", "time", "power", "pixel", "split", "deep", "mid", "high"].map((name) => [name, gl.getUniformLocation(program, name)]));
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    this.clock = 20;
    this.power = 0;
  }

  /**
   * `x`, `y` and `s` are where the light comes from, in css pixels.
   * The push look comes from the sides: `y` is the middle of the words and `s` the top of the thumb keyboard.
   */
  resize(width, height, { x, y, s } = { x: 0, y: 0, s: 0 }, sharpness = window.devicePixelRatio || 1) {
    const { canvas, gl, at } = this;
    // sharp on a laptop, and never more pixels than one can fill every frame
    const ratio = Math.min(2, sharpness, Math.sqrt(6e6 / (width * height)));
    const cell = CELL.map((v) => Math.round(v * ratio));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(at.size, canvas.width, canvas.height);
    gl.uniform2f(at.cell, ...cell);
    gl.uniform1f(at.pixel, ratio);
    gl.uniform3f(at.belt, x / height, y / height, s / height);
    if (ratio !== this.ratio) {
      this.ratio = ratio;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawLetters(cell, ratio));
    }
    this.stale = true;
  }

  /** Runs faster and brighter with `power`. `still` leaves one quiet frame up. */
  draw(dt, power, still) {
    this.wear(getPreferences().accent);
    if (still && !this.stale) return;
    if (!still) {
      this.power += (power - this.power) * Math.min(1, dt * 4);
      this.clock += dt * (0.8 + this.power * 5);
      // nobody typing: every other frame is plenty
      this.skip = !this.skip && this.power < 0.02 && !this.stale;
      if (this.skip) return;
    }
    this.stale = false;
    this.gl.uniform1f(this.at.time, this.clock);
    this.gl.uniform1f(this.at.power, this.power);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  wear(accent) {
    if (accent === this.accent) return;
    this.accent = accent;
    const { gl, at } = this;
    ["deep", "mid", "high"].forEach((name, i) => gl.uniform3f(at[name], ...ACCENTS[accent].sky[i]));
    this.stale = true;
  }

  /** Where the two lights meet, 0 to 1. Only the push look has two. */
  setSplit(split) {
    this.gl.uniform1f(this.at.split, split);
  }

  destroy() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

function drawLetters([width, height], ratio) {
  const canvas = document.createElement("canvas");
  canvas.width = width * RAMP.length;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.font = `500 ${12.5 * ratio}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "white";
  [...RAMP].forEach((char, i) => ctx.fillText(char, (i + 0.5) * width, height / 2));
  return canvas;
}
