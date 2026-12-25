// Shader pieces for <ShaderBackground />. Stops run from the page background (stop 0) to the
// strongest ink, so each piece sits flush on the surface it's drawn over.

const ASCII_STOPS = ["#08070B", "#1A1430", "#3A2A7A", "#6E45E6", "#A98BFF"];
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
  { text, cell = 10, fit = 0.86, align = "center", haze = 0.42, weight = 700 } = {}
) {
  const font = (px) => `${weight} ${px}px "Rubik Variable", ui-sans-serif, sans-serif`;
  return {
    glsl: ASCII_GLSL.replace("CELL_W", f1(cell))
      .replace("CELL_H", f1(Math.round(cell * 1.4)))
      .replace("HAZE", f1(haze))
      .replace(/GLYPHS/g, f1(ASCII_RAMP.length)),
    stops: ASCII_STOPS,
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
