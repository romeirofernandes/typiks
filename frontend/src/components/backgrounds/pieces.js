// Shader pieces for <ShaderBackground />. Stops run from the page background (stop 0) to the
// strongest ink, per theme, so each piece sits flush on the surface it's drawn over.

const TERRACES_STOPS = {
  light: ["#FFFFFF", "#F8FBE8", "#EEF5C4", "#E1ED92", "#D4E46A", "#B6C84F", "#8D9E34"],
  dark: ["#0D0D0D", "#121410", "#1C2012", "#343C18", "#63712A", "#A2B448", "#D9E96E"],
};

// Terraces (stepped gradient rows) by Anant Jain / Designpixil, MIT. Recoloured to typiks lime.
// The rows reach in from both edges and deepen toward the bottom, leaving the centre clear for copy.
const TERRACES_GLSL = `
vec3 scene(vec2 p) {
  float W = S.x, H = S.y, mob = step(S.x, 700.); const float rh = 36., sw = 12.;
  float top0 = mix(112., 96., mob);
  if (p.y < top0) return stop(0);
  float row = floor((p.y - top0) / rh), yc = top0 + (row + .5) * rh, v = yc / H;
  float reach = mix(.06 + .17 * smoothstep(.15, .42, v) * (1. - smoothstep(.46, .6, v)) + .5 * smoothstep(.56, 1., v), .02 + .55 * smoothstep(.55, 1., v), mob);
  reach = sat(reach + (hash12(vec2(row, 3.)) - .5) * .07);
  float R = floor(W * reach / (sw * 2.)) * sw * 2., right = step(W * .5, p.x), d = min(p.x, W - p.x);
  float breath = sat(.5 + .7 * sin(T * .45 + row * 1.3 + right * 2.1));
  if (d > R + sw * 2.) return stop(0);
  float tip = step(R, d), s = floor(p.x / sw), g = min(d / max(R, 1.), 1.);
  float t = (1. - g) * (.7 + .3 * hash12(vec2(row, 7.))) + .16 + (hash12(vec2(s, row)) - .5) * .12;
  float run = step(.72, hash12(vec2(row, floor(s / 5.)))) * step(.25, g);
  t = mix(t, .3 + .28 * hash12(vec2(row, floor(s / 5.) + 9.)), run);
  float wave = .5 + .5 * sin(g * 5.5 - T * .7 + row * .5); t -= .08 * wave * wave * (1. - run);
  t = floor(sat(t) * 14.) / 14.;
  vec3 c = ramp(t);
  c = mix(c, stop(0), (1. - step(1.2 / DPR, fract(p.x / sw) * sw)) * .12);
  return mix(c, mix(stop(0), c, breath * .85), tip);
}`;

export function terracesPiece(isDark) {
  return {
    glsl: TERRACES_GLSL,
    stops: TERRACES_STOPS[isDark ? "dark" : "light"],
    grain: 0.018,
  };
}

const ASCII_STOPS = {
  light: ["#FFFFFF", "#ECEFD9", "#C3D162", "#7B8A2C", "#17171C"],
  dark: ["#0D0D0D", "#1E2016", "#4A5520", "#9DB03C", "#D9E96E"],
};
const ASCII_RAMP = " .:-=+*#%@";

// Text painted big on a hidden 2D layer, then re-drawn as ASCII cells with an ordered dither between
// glyph densities. A light sweeps across the art, a haze drifts around it, and a few cells flicker.
const ASCII_GLSL = `
vec3 scene(vec2 p) {
  vec2 C = vec2(CELL_W, CELL_H);
  vec2 cell = floor(p / C), uv = fract(p / C), cc = (cell + .5) * C;
  float ink = paintAt(cc).a;
  float n = fbm(cc * .0032 + vec2(T * .045, -T * .03)) * .5 + .5;
  float sweep = .5 + .5 * sin(cc.x * .009 - cc.y * .004 - T * 1.1);
  float flick = step(.988, hash12(cell + floor(T * 7.)));
  float haze = smoothstep(.52, 1., n) * HAZE;
  float d = sat(max(ink * (.55 + .45 * sweep), haze) + flick * .3);
  float idx = clamp(floor(d * (GLYPHS - 1.) + bayer4(cell) * .85), 0., GLYPHS - 1.);
  float g = glyph(idx, uv);
  vec3 col = mix(ramp(.3 + .45 * d), ramp(1.), step(.45, ink));
  return mix(stop(0), col, g);
}`;

const f1 = (n) => n.toFixed(1);

/**
 * ASCII art of `text`, sized to fill the canvas.
 * fit: share of the box the text may take; align: "center" | "bottom".
 */
export function asciiTextPiece(
  isDark,
  { text, cell = 10, fit = 0.86, align = "center", haze = 0.42, weight = 700 } = {}
) {
  const font = (px) => `${weight} ${px}px "Chakra Petch", ui-sans-serif, sans-serif`;
  return {
    glsl: ASCII_GLSL.replace("CELL_W", f1(cell))
      .replace("CELL_H", f1(Math.round(cell * 1.4)))
      .replace("HAZE", f1(haze))
      .replace(/GLYPHS/g, f1(ASCII_RAMP.length)),
    stops: ASCII_STOPS[isDark ? "dark" : "light"],
    grain: 0.012,
    fps: 30,
    atlas: ASCII_RAMP,
    atlasFont: '600 44px "IBM Plex Mono", ui-monospace, monospace',
    fonts: [font(64)],
    paint(ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      ctx.font = font(100);
      const m = ctx.measureText(text);
      const textH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || 72;
      const scale = Math.min((w * fit) / Math.max(m.width, 1), (h * fit) / textH);
      const px = 100 * scale;
      ctx.font = font(px);
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      const ascent = m.actualBoundingBoxAscent * scale;
      const descent = m.actualBoundingBoxDescent * scale;
      const y = align === "bottom" ? h - descent - h * 0.04 : (h + ascent - descent) / 2;
      ctx.fillText(text, w / 2, y);
    },
  };
}
