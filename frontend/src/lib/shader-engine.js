/*
  WebGL2 hero-background engine, ported from Terraces (pixilui.com/backgrounds/terraces).
  MIT License. Copyright (c) 2026 Designpixil. Shader and engine by Anant Jain.
  https://pixilui.com/backgrounds/files/LICENSE.txt

  A piece is { glsl, stops, grain?, fps?, atlas?, atlasFont?, paint?, fonts? }. Its glsl defines
  `vec3 scene(vec2 p)` returning sRGB for a point in CSS px (origin top-left, S = size in CSS px).
  Stops are an OKLab ramp, so a piece can be recoloured per theme without touching the shader.
*/

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
function oklab(h) {
  const [r, g, b] = hex(h).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const PRELUDE = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uDpr, uT, uGrain, uAtlasN; uniform vec3 uLab[12]; uniform int uN; uniform sampler2D uAtlas, uPaint;
out vec4 fragColor;
vec2 S; float DPR, T;
const float PI = 3.14159265, TAU = 6.2831853;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f); return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y); }
vec3 mod289(vec3 x) { return x - floor(x * (1. / 289.)) * 289.; } vec2 mod289(vec2 x) { return x - floor(x * (1. / 289.)) * 289.; }
vec3 permute(vec3 x) { return mod289(((x * 34.) + 1.) * x); }
float snoise(vec2 v) { const vec4 C = vec4(.211324865405187, .366025403784439, -.577350269189626, .024390243902439);
  vec2 i = floor(v + dot(v, C.yy)), x0 = v - i + dot(i, C.xx), i1 = (x0.x > x0.y) ? vec2(1, 0) : vec2(0, 1); vec4 x12 = x0.xyxy + C.xxzz; x12.xy -= i1; i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0, i1.y, 1)) + i.x + vec3(0, i1.x, 1)), m = max(.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.); m = m * m; m = m * m;
  vec3 x = 2. * fract(p * C.www) - 1., h = abs(x) - .5, ox = floor(x + .5), a0 = x - ox; m *= 1.79284291400159 - .85373472095314 * (a0 * a0 + h * h);
  vec3 g; g.x = a0.x * x0.x + h.x * x0.y; g.yz = a0.yz * x12.xz + h.yz * x12.yw; return 130. * dot(m, g); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * snoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s; }
vec3 fromLab(vec3 c) { float l = c.x + .3963377774 * c.y + .2158037573 * c.z, m = c.x - .1055613458 * c.y - .0638541728 * c.z, s = c.x - .0894841775 * c.y - 1.291485548 * c.z; l = l * l * l; m = m * m * m; s = s * s * s;
  return vec3(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s); }
vec3 toSrgb(vec3 c) { c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
vec3 labAt(float t) { t = clamp(t, 0., 1.) * float(uN - 1); int k = min(uN - 2, int(floor(t))); return mix(uLab[k], uLab[k + 1], t - float(k)); }
vec3 ramp(float t) { return toSrgb(fromLab(labAt(t))); }
vec3 stop(int k) { return toSrgb(fromLab(uLab[k])); }
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(.5, a.y * .75))); }
float bayer4(vec2 a) { return bayer2(.5 * a) * .25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(.5 * a) * .25 + bayer2(a); }
float sat(float x) { return clamp(x, 0., 1.); }
float glyph(float idx, vec2 uv) { return texture(uAtlas, vec2((idx + clamp(uv.x, .02, .98)) / uAtlasN, clamp(uv.y, .02, .98))).r; }
// the piece's 2D-canvas layer at a point in CSS px
vec4 paintAt(vec2 p) { return texture(uPaint, p * DPR / uRes); }
`;
const MAIN = `
void main() { S = uRes / uDpr; DPR = uDpr; T = uT; vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  vec3 c = scene(p); c += (hash12(gl_FragCoord.xy + 17.31) - .5) * uGrain; fragColor = vec4(clamp(c, 0., 1.), 1.); }`;
const VERT = `#version 300 es
in vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }`;

function mount(canvas, piece, dpr) {
  const gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: false });
  if (!gl) throw new Error("WebGL2 unavailable");
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, PRELUDE + piece.glsl + MAIN));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(prog, n);
  const texParams = (filter) => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };

  // Glyph atlas for pieces drawn with characters: one 48 x 64 cell per character, white on black.
  if (piece.atlas) {
    const cw = 48, chh = 64, chars = [...piece.atlas];
    const cv = document.createElement("canvas");
    cv.width = cw * chars.length;
    cv.height = chh;
    const g = cv.getContext("2d");
    g.fillStyle = "#000";
    g.fillRect(0, 0, cv.width, chh);
    g.fillStyle = "#fff";
    g.font = piece.atlasFont;
    g.textAlign = "center";
    g.textBaseline = "middle";
    chars.forEach((ch, k) => g.fillText(ch, k * cw + cw / 2, chh / 2 + 2));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    texParams(gl.LINEAR);
    gl.uniform1i(U("uAtlas"), 0);
    gl.uniform1f(U("uAtlasN"), chars.length);
  } else gl.uniform1f(U("uAtlasN"), 1);

  const labs = piece.stops.map(oklab);
  gl.uniform3fv(U("uLab"), new Float32Array(labs.flat()));
  gl.uniform1i(U("uN"), labs.length);
  gl.uniform1f(U("uGrain"), piece.grain ?? 0.03);

  // Pieces with paint(ctx, w, h) get a 2D-canvas layer at device size, repainted when the size changes.
  const pc = piece.paint ? document.createElement("canvas") : null;
  let ptex = null;
  if (pc) {
    ptex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, ptex);
    texParams(gl.LINEAR);
    gl.uniform1i(U("uPaint"), 1);
  }
  const repaint = () => {
    pc.width = canvas.width;
    pc.height = canvas.height;
    const g = pc.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    piece.paint(g, pc.width / dpr, pc.height / dpr);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, ptex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pc);
  };
  const size = () => {
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      if (pc) repaint();
    } else if (pc && pc.width !== w) repaint();
  };
  const uRes = U("uRes"), uDpr = U("uDpr"), uT = U("uT");
  const draw = (t) => {
    size();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uDpr, dpr);
    gl.uniform1f(uT, t);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return { draw, gl };
}

/*
  Runs a piece on a canvas: slow motion when allowed, one still frame otherwise (reduced motion,
  off screen, hidden tab), a redraw on resize, and onFail when WebGL2 is missing or the context is lost.
*/
export function createShaderPlayer(canvas, piece, { animate = true, speed = 1, time = 8, dpr, onFail } = {}) {
  const ratio = dpr ?? Math.min(2, window.devicePixelRatio || 1);
  let t = time, bg = null, raf = 0, last = 0, drawn = -1e9, dead = false, visible = true;
  const gap = 1000 / (piece.fps || 60) - 2;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const moving = () => animate && speed > 0 && !reduce?.matches && visible && !document.hidden;
  let ro = null, io = null;

  const frame = (now) => {
    raf = 0;
    if (dead || !bg) return;
    if (last) t += ((now - last) / 1000) * speed;
    if (!last || now - drawn >= gap) {
      drawn = now;
      try {
        bg.draw(t);
      } catch (error) {
        fail(error);
        return;
      }
    }
    if (moving()) {
      last = now;
      raf = requestAnimationFrame(frame);
    } else last = 0;
  };
  const kick = () => {
    if (!raf && bg && !dead) raf = requestAnimationFrame(frame);
  };
  const onLost = (event) => {
    event.preventDefault();
    fail(new Error("WebGL context lost"));
  };
  function cleanup() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    ro?.disconnect();
    io?.disconnect();
    reduce?.removeEventListener?.("change", kick);
    document.removeEventListener("visibilitychange", kick);
    canvas.removeEventListener("webglcontextlost", onLost);
  }
  function fail(error) {
    if (dead) return;
    dead = true;
    cleanup();
    onFail?.(error);
  }

  (async () => {
    // Pieces drawn with glyphs or painted text wait briefly for their fonts.
    const fonts = [piece.atlasFont, ...(piece.fonts || [])].filter(Boolean);
    if (fonts.length && document.fonts?.load) {
      await Promise.race([
        Promise.all(fonts.map((f) => document.fonts.load(f).catch(() => []))),
        new Promise((r) => setTimeout(r, 1200)),
      ]);
    }
    if (dead) return;
    try {
      bg = mount(canvas, piece, ratio);
    } catch (error) {
      fail(error);
      return;
    }
    canvas.addEventListener("webglcontextlost", onLost);
    ro = new ResizeObserver(kick);
    ro.observe(canvas);
    io = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1]?.isIntersecting ?? true;
      if (visible) kick();
    });
    io.observe(canvas);
    reduce?.addEventListener?.("change", kick);
    document.addEventListener("visibilitychange", kick);
    kick();
  })();

  return {
    set(next) {
      if ("animate" in next) animate = next.animate !== false;
      if (typeof next.speed === "number") speed = next.speed;
      kick();
    },
    destroy() {
      if (dead) return;
      dead = true;
      cleanup();
      try {
        bg?.gl.getExtension("WEBGL_lose_context")?.loseContext();
      } catch {
        // already gone
      }
      bg = null;
    },
  };
}
