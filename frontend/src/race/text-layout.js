const canvas = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");

/**
 * Where every letter goes, worked out once from the font instead of asked of the page on every key.
 * `x[i]` is the left edge of the letter at i; there is one more entry for the caret after the last one.
 */
export function layOut(text, { size, family, weight }) {
  canvas.font = `${weight} ${size}px ${family}`;
  canvas.fontKerning = "none"; // every letter keeps its own width, on the canvas and on the page
  const widths = new Map();
  const widthOf = (char) => {
    if (!widths.has(char)) widths.set(char, canvas.measureText(char).width);
    return widths.get(char);
  };
  const x = new Float64Array(text.length + 1);
  for (let i = 0; i < text.length; i++) x[i + 1] = x[i] + widthOf(text[i]);
  const words = [];
  for (let start = 0; start < text.length; ) {
    const space = text.indexOf(" ", start);
    const end = space === -1 ? text.length : space;
    words.push({ start, end, x: x[start] });
    start = end + 1;
  }
  return { x, words };
}

/** The place between two letters, for a caret on its way from one to the next. */
export function between(x, index) {
  const i = Math.max(0, Math.min(x.length - 1, Math.floor(index)));
  return x[i] + ((x[i + 1] ?? x[i]) - x[i]) * (index - i);
}
