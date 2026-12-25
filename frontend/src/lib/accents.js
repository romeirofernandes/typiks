/**
 * The colour that is yours: your caret, your side of the light, what is selected. `on` is for text on top of it, and
 * `sky` is the same colour as light, from its shadow to its brightest, for the shader. No orange: that is always them.
 */
export const ACCENTS = {
  violet: { name: "Violet", color: "#a98bff", on: "#130a26", sky: [[0.13, 0.075, 0.32], [0.43, 0.27, 0.9], [0.73, 0.62, 1]] },
  blue: { name: "Blue", color: "#6cb8ff", on: "#04182b", sky: [[0.035, 0.11, 0.3], [0.12, 0.4, 0.9], [0.55, 0.79, 1]] },
  teal: { name: "Teal", color: "#4fe0cd", on: "#03201c", sky: [[0.02, 0.15, 0.16], [0.05, 0.53, 0.52], [0.5, 0.95, 0.88]] },
  lime: { name: "Lime", color: "#c3f25c", on: "#162004", sky: [[0.09, 0.14, 0.02], [0.38, 0.57, 0.08], [0.82, 0.97, 0.45]] },
  pink: { name: "Pink", color: "#ff8ac4", on: "#2b0619", sky: [[0.25, 0.05, 0.16], [0.82, 0.22, 0.53], [1, 0.66, 0.84]] },
};
export const DEFAULT_ACCENT = "violet";
export const isAccent = (value) => Object.hasOwn(ACCENTS, value);
