// The bench everything stands on: map lines cut into a dark top, lit from the same side as the machine.
const VERTEX = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size, heart;
uniform float unit, dpr, drift, power;
out vec4 color;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 p = gl_FragCoord.xy;
  vec2 off = (p - heart) / unit;
  vec2 q = off / 235.0 + vec2(40.0 + drift, 20.0);
  float height = noise(q) * 6.4 + noise(q * 2.1 + vec2(3.0, -drift * 0.6)) * 2.4;
  vec2 slope = vec2(dFdx(height), dFdy(height));
  float steep = max(length(slope), 1e-4);
  float index = floor(height + 0.5);
  float heavy = 1.0 - step(0.5, mod(index, 4.0));
  float away = (height - index) / steep / dpr;
  float wide = mix(0.95, 1.7, heavy);
  float cut = exp(-away * away / (wide * wide));
  // one wall of the groove catches the light and the other loses it
  float wall = away / wide * cut * dot(slope / steep, normalize(vec2(-0.5, 0.8)));

  float near = exp(-length(off * vec2(0.75, 1.0)) / 330.0);
  vec2 uv = p / size;
  float lamp = smoothstep(1.15, 0.0, length((uv - vec2(0.42, 0.72)) * vec2(1.0, 0.85)));
  vec3 top = mix(vec3(0.058, 0.061, 0.072), vec3(0.128, 0.132, 0.152), lamp);
  top += (hash(p) - 0.5) * 0.017 + (noise(p / dpr / vec2(90.0, 1.6)) - 0.5) * 0.009;
  top *= 1.0 - cut * mix(0.34, 0.5, heavy);
  top += wall * mix(0.05, 0.085, heavy) * (0.5 + lamp);
  top += vec3(0.80, 0.88, 0.36) * near * (cut * mix(0.1, 0.3, heavy) + 0.035) * power;
  color = vec4(top, 1.0);
}`;

/** Returns `draw`, or null where there is no WebGL and the page's own dark has to do. */
export function makeBench(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(["size", "heart", "unit", "dpr", "drift", "power"].map((name) => [name, gl.getUniformLocation(program, name)]));

  return ({ w, h, dpr, x, y, unit, drift, power }) => {
    const [W, H] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
      gl.viewport(0, 0, W, H);
    }
    gl.uniform2f(at.size, W, H);
    gl.uniform2f(at.heart, x * dpr, H - y * dpr);
    gl.uniform1f(at.unit, unit * dpr);
    gl.uniform1f(at.dpr, dpr);
    gl.uniform1f(at.drift, drift);
    gl.uniform1f(at.power, power);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
