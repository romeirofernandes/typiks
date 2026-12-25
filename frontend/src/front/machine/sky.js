// The light coming off the belt, written in letters. One shader over the whole page, drawn by the machine's own loop.
const RAMP = " .-+=xoeasXS08"; // darkest to brightest
const CELL = [10, 18];

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size, cell;   // of the page and of one letter, in pixels
uniform vec3 belt;         // where the machine stands (x, y) and its scale, in page heights
uniform float time, power, pixel;
uniform sampler2D letters;
out vec4 color;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float cloud(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .28 + noise(p * 4.3 + 3.) * .17; }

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
}

vec3 tint(float l) {
  vec3 c = mix(vec3(.031, .029, .040), vec3(.13, .075, .32), smoothstep(0., .32, l));
  c = mix(c, vec3(.43, .27, .90), smoothstep(.22, .72, l));
  return mix(c, vec3(.73, .62, 1.), smoothstep(.68, 1.08, l));
}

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

  float count = float(${RAMP.length});
  float index = floor(clamp(k, 0., .999) * count) * step(.17, hash(at + 3.));
  float letter = texture(letters, vec2((index + fract(f.x / cell.x)) / count, fract(f.y / cell.y))).a;
  vec3 base = tint(l * .86 + (hash(floor(f / pixel)) - .5) * .055);
  // letters glow where it is dark and cut into the light where it is bright
  vec3 ink = mix(tint(min(1.1, k * .75 + .42)), base * .52, smoothstep(.62, .9, l));
  color = vec4(mix(base, ink, letter * smoothstep(.03, .2, k) * .85) + (hash(f) - .5) * .022, 1.);
}`;

export class Sky {
  /** Returns null where there is no WebGL2; the page is simply dark then. */
  static on(canvas) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    return new Sky(canvas, gl, program);
  }

  constructor(canvas, gl, program) {
    this.canvas = canvas;
    this.gl = gl;
    gl.useProgram(program);
    this.at = Object.fromEntries(["size", "cell", "belt", "time", "power", "pixel"].map((name) => [name, gl.getUniformLocation(program, name)]));
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    this.clock = 20;
    this.power = 0;
  }

  /** `x`, `y` and `s` are where the machine stands, in css pixels. */
  resize(width, height, { x, y, s }) {
    const { canvas, gl, at } = this;
    // sharp on a laptop, and never more pixels than one can fill every frame
    const ratio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(6e6 / (width * height)));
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
