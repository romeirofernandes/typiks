import { BELT, HEAD, Sky } from "./sky";

const HITS = 8;
const ROLL_MS = 400; // the way torph.dev moves a number: what changed rolls down, the rest stays
export const DIGIT = 0.62; // the room for one digit, in letter heights; front.css has it too
const DIGITS = 3;
const WIDE = 1.9; // room for three of them, in letters
const easeOut = (t) => (t < 1 ? 1 - 2 ** (-10 * t) : 1);
const PAD = 0.1; // room around the digits, in letters

const SHADER = `${HEAD}${BELT}
uniform sampler2D digits;   // red: the number that was, green: the number that is
uniform vec4 area;          // where that picture is on the page
uniform vec3 roll;          // how far the new digits are, and how much there is to see of the old and the new ones
uniform float changed[${DIGITS}], advance; // which digits roll, and how wide one is in that picture
uniform float heat, birth, line; // line: the middle of the words, in page heights
uniform vec3 hits[${HITS}]; // where the light was struck, and how long ago
uniform vec2 pointer;

// the old digit and the new one at a place in the picture, and how much of each is there
vec4 digit(vec2 uv, float blur) {
  int i = clamp(int(floor((uv.x - ${(PAD / (WIDE + 2 * PAD)).toFixed(4)}) / advance)), 0, ${DIGITS - 1});
  if (changed[i] < .5) return vec4(0., textureLod(digits, uv, blur).g, 0., 1.);
  // they go in and out inside their own line, never over what is around it
  float inside = smoothstep(.02, .14, uv.y) * (1. - smoothstep(.88, .98, uv.y));
  float before = textureLod(digits, uv - vec2(0., roll.x * .85), blur).r;
  float now = textureLod(digits, uv + vec2(0., (1. - roll.x) * .85), blur).g;
  return vec4(before, now, roll.yz * mix(inside, 1., step(1., roll.x)));
}
void main() {
  vec2 f = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  vec2 at = floor(f / cell);
  vec2 p = f / size.y, c = (at + .5) * cell / size.y;
  vec2 uv = (f - area.xy) / area.zw, near = ((at + .5) * cell - area.xy) / area.zw;

  float ring = 0., spark = 0.;
  for (int i = 0; i < ${HITS}; i++) {
    float d = distance(c, hits[i].xy), age = hits[i].z;
    ring += exp(-pow((d - age * .75) * 15., 2.)) * exp(-age * 4.2);
    spark += exp(-d * d * 260.) * exp(-age * 6.);
  }
  // fire that climbs: slow when nobody types, and it reaches the top when you are fast
  float up = clamp((area.y + area.w * .8) / size.y - c.y, 0., 1.) * size.y / area.w * 1.5;
  float flow = cloud(vec2(c.x * 3.2 + sin(time * .13), c.y * 4.6 + time * .34));
  float sweep = exp(-pow(fract(time * .055) * 3.4 - .7 - c.x * .9 - c.y * .35, 2.) * 26.);
  float touch = exp(-dot(c - pointer, c - pointer) * 34.);
  float burn = .44 + .62 * (flow - .38) + heat * (.40 - .16 * up) - .13 * up * (1. - heat) + sweep * .30 + touch * .30 + ring * .55 + spark * .6;
  float lit = smoothstep(0., .3, birth * 1.3 - hash(at + 5.) * .55 - clamp(near.x, 0., 1.) * .45);
  burn = clamp(burn * lit, .035, 1.12);

  vec4 sharp = digit(uv, 0.), soft = digit(uv, 3.);
  vec2 there = smoothstep(.42, .58, sharp.xy) * sharp.zw;
  float shape = max(there.x, there.y);
  float rim = max(there.x * (1. - smoothstep(.45, .98, soft.x)), there.y * (1. - smoothstep(.45, .98, soft.y)));

  // the page: the light off the bottom, which stays off the number
  float hush = smoothstep(.0, .25, abs(c.y - line));
  float l = clamp(light(p) * mix(.35, 1., hush), 0., 1.);
  float k = clamp(light(c) * mix(.35, 1., hush), 0., 1.) * (.72 + .5 * noise(at * vec2(.35, .9)));
  vec3 base = tint(l * .72);
  vec3 page = mix(base, mix(tint(min(1.1, k * .75 + .42)), base * .52, smoothstep(.62, .9, l)), glyph(k, at, f) * smoothstep(.03, .2, k) * .85);

  // the number: letters glow where it is dark and cut into it where it is bright
  float grain = burn * (.80 + .34 * noise(at * vec2(.6, 1.3) + floor(time * 1.6)));
  vec3 body = tint(.16 + burn * .72);
  vec3 ink = mix(tint(min(1.1, burn * .7 + .55)), body * .52, step(.5, burn)); // never in between: there it would be the color of the digit
  body = mix(body, ink, letter(clamp(grain, .4, .99), f) * .9);
  body = mix(body, tint(1.02), rim * (.42 + .4 * heat) * lit);
  color = vec4(mix(page, body, shape) + (hash(f) - .5) * .022, 1.);
}`;

/** The light behind the pages, with a number burning in it. `power` runs it faster; `heat` is how bright it burns. */
export class NumberSky extends Sky {
  static on(canvas) {
    return super.on(canvas, SHADER);
  }

  constructor(canvas, gl, program) {
    super(canvas, gl, program);
    ["digits", "area", "roll", "changed", "advance", "heat", "birth", "line", "hits", "pointer"].forEach((name) => { this.at[name] = gl.getUniformLocation(program, name); });
    this.picture = document.createElement("canvas");
    this.texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    gl.uniform1i(this.at.digits, 1);
    gl.activeTexture(gl.TEXTURE0);
    this.hits = Array.from({ length: HITS }, () => [0, 0, 99]);
    this.before = this.now = "";
    this.changed = Array(DIGITS).fill(0);
    this.born = this.flipped = -Infinity;
    this.heat = 0;
    this.pointer = [-9, -9];
  }

  /** `box` is where the digits go, in css pixels from the top left: { left, base, size, advance }, and `line` the height where the light keeps quiet. */
  place(width, height, { box, line }, sharpness) {
    this.page = { width, height };
    this.box = box;
    this.resize(width, height, { x: width * 0.5, y: height * 1.12, s: 1 }, sharpness);
    this.gl.uniform1f(this.at.line, line / height);
    this.paint();
  }

  show(text) {
    if (text === this.now) return;
    this.before = this.now;
    this.changed = Array.from({ length: DIGITS }, (_, i) => Number(text.length !== this.before.length || text[i] !== this.before[i]));
    this.now = text;
    this.flipped = performance.now();
    this.paint();
  }

  /** A ring of light somewhere in the digits. */
  strike() {
    if (!this.box) return;
    const { left, base, size, advance } = this.box;
    const { height } = this.page;
    this.hits.pop();
    this.hits.unshift([(left + advance * this.now.length * Math.random()) / height, (base - size * 0.7 * Math.random()) / height, 0]);
  }

  point(x, y) {
    if (this.page) this.pointer = [x / this.page.height, y / this.page.height];
  }

  paint() {
    if (!this.box) return;
    const { gl, picture, box: { left, base, size, advance }, ratio } = this;
    const area = { x: left - size * PAD, y: base - size * (0.75 + PAD), width: size * (WIDE + 2 * PAD), height: size * (0.75 + 2 * PAD) };
    // as sharp as the page, up to what is quick to hand over a few times a second
    const scale = Math.min(ratio, 1400 / area.width);
    picture.width = Math.round(area.width * scale);
    picture.height = Math.round(area.height * scale);
    const ctx = picture.getContext("2d");
    ctx.scale(scale, scale);
    ctx.font = `500 ${size}px "Rubik Variable", sans-serif`;
    ctx.textAlign = "center";
    ctx.globalCompositeOperation = "lighter";
    [[this.before, "#f00"], [this.now, "#0f0"]].forEach(([text, fill]) => {
      ctx.fillStyle = fill;
      // every digit gets the same room, so the number does not jump about
      [...text].forEach((digit, i) => ctx.fillText(digit, size * PAD + advance * (i + 0.5), size * (0.75 + PAD)));
    });
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform4f(this.at.area, area.x * ratio, area.y * ratio, area.width * ratio, area.height * ratio);
    gl.uniform1f(this.at.advance, advance / area.width);
    gl.uniform1fv(this.at.changed, this.changed);
    this.stale = true;
  }

  burn(dt, { heat, power, still }) {
    const { gl, at } = this;
    const now = performance.now();
    if (this.born < 0) this.born = now;
    this.heat += (heat - this.heat) * (1 - Math.exp(-3.5 * dt));
    this.hits.forEach((hit) => { hit[2] += dt; });
    const t = still ? 1 : Math.min(1, (now - this.flipped) / ROLL_MS);
    gl.uniform3f(at.roll, easeOut(t), Math.max(0, 1 - t / 0.45), Math.min(1, t / 0.25));
    gl.uniform1f(at.heat, this.heat);
    gl.uniform1f(at.birth, still ? 1 : Math.min(1, (now - this.born) / 1100));
    gl.uniform3fv(at.hits, this.hits.flat());
    gl.uniform2f(at.pointer, ...this.pointer);
    if (still && Math.abs(heat - this.heat) > 0.02) this.stale = true;
    this.stale ||= !still; // every frame: this is what they came to look at
    this.draw(dt, power, still);
  }
}
