import { useEffect, useRef } from "react";
import { usePreferences } from "@/hooks/usePreferences";
import { ACCENTS } from "@/lib/accents";
import { isCalm } from "@/race/motion";

// Two pieces of glass, one lit by you and one by them. From "Duet" on backdrops.fun, MIT, Copyright (c) 2026 Palak Sharma.
// Changed: only this scene, no pointer, and the rainbow leans to the colours of a race.
const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float t;
uniform vec3 mine;
out vec4 frag;
float bell(float x) { return exp(-x * x); }
vec3 prism(float d, float w, float s) { float u = d / w; return vec3(bell(u + s), bell(u), bell(u - s)); }
vec3 glass(float d, float k, float a) {
  float b = .52 + .46 * sin(k + a);
  vec3 c = prism(d, .006 + .012 * b, .97) * 1.18;
  c += prism(d + .038 + .022 * b, .046, 1.14) * .31;
  c += prism(d - .044, .0035, .89) * .73;
  c += prism(d - .062 - .014 * b, .0015, .74) * .96;
  c += prism(d - .071 - .02 * b, .001, .44) * .59;
  return c;
}
void main() {
  vec2 p = (gl_FragCoord.xy - size * .5) / size.y;
  p.y = -p.y;
  vec2 q = vec2(p.x * cos(.18) - p.y * sin(.18), p.x * sin(.18) + p.y * cos(.18));
  float x = abs(q.x) - .092, s = q.x < 0. ? -1. : 1.;
  float y = q.y + .046 * s - .095 * sin(3. * x) * s;
  float w = .12 + .14 * x + .037 * sin(5. * x + s);
  float bend = .88 * y * y / (w + .15) + .08 * sin(9. * y) * y;
  float d = bend - x;
  float f = sin(5. * x - 1.7 * s + .78 * sin(t));
  vec3 c = glass(d + .155 + .065 * f + .1 * y * s, 9. * y + s, s * t) * (.59 + .38 * cos(6. * y - t));
  c += glass(-d - .055, 6. * x, -t) * .31;
  c += prism(d, .002, .96) * 1.1 + prism(d + .032, .006, .72) * .56;
  c += prism(d + .025 + .3 * x + .074 * f, .014, .97) * .76;
  c += prism(d + .056 + .42 * x + .13 * f, .068, 1.25) * .18;
  c *= 1. - smoothstep(0., .004, d);
  float light = dot(c, vec3(.4, .4, .3));
  vec3 own = (s < 0. ? mine : vec3(1., .56, .24)) * light * 1.35;
  frag = vec4(vec3(.031, .029, .040) + mix(c, own, .82), 1.);
}`;

export function Duet({ className }) {
  const { accent } = usePreferences();
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current.appendChild(document.createElement("canvas"));
    canvas.className = "absolute inset-0 size-full";
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) return () => canvas.remove();
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    const at = (name) => gl.getUniformLocation(program, name);
    gl.uniform3f(at("mine"), ...ACCENTS[accent].sky[1].map((part, i) => (part + ACCENTS[accent].sky[2][i]) / 2));
    let stale = true;
    const resize = () => {
      const ratio = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = canvas.clientWidth * ratio;
      canvas.height = canvas.clientHeight * ratio;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(at("size"), canvas.width, canvas.height);
      stale = true;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    let last = 0;
    let frame = requestAnimationFrame(function tick(now) {
      frame = requestAnimationFrame(tick);
      if ((isCalm() && !stale) || now - last < 30) return;
      last = now;
      stale = false;
      gl.uniform1f(at("t"), isCalm() ? 1 : (now / 1400) % (Math.PI * 2));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    };
  }, [accent]);
  return <div ref={ref} aria-hidden="true" className={className} />;
}
