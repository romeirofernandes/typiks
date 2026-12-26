const canvas = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");

/**
 * Where every letter goes, worked out once from the font instead of asked of the page on every key.
 * `x[i]` and `line[i]` belong to the letter at i; there is one more entry for the caret after the last one.
 */
export function layOut(text, { size, family, weight, width = Infinity }) {
  canvas.font = `${weight} ${size}px ${family}`;
  canvas.fontKerning = "none"; // every letter keeps its own width, on the canvas and on the page
  const widths = new Map();
  const widthOf = (char) => {
    if (!widths.has(char)) widths.set(char, canvas.measureText(char).width);
    return widths.get(char);
  };
  const x = new Float64Array(text.length + 1);
  const line = new Uint16Array(text.length + 1);
  const words = [];
  let at = 0;
  let row = 0;
  for (let start = 0; start < text.length; ) {
    const space = text.indexOf(" ", start);
    const end = space === -1 ? text.length : space;
    let wide = 0;
    for (let i = start; i < end; i++) wide += widthOf(text[i]);
    if (at > 0 && at + wide > width) {
      at = 0;
      row += 1;
    }
    words.push({ start, end, line: row, x: at });
    for (let i = start; i <= end; i++) {
      x[i] = at;
      line[i] = row;
      at += i < end ? widthOf(text[i]) : widthOf(" ");
    }
    start = end + 1;
  }
  return { x, line, words, lines: row + 1 };
}

/** The place between two letters, for a caret on its way from one to the next. */
export function between(x, index) {
  const i = Math.max(0, Math.min(x.length - 1, Math.floor(index)));
  return x[i] + ((x[i + 1] ?? x[i]) - x[i]) * (index - i);
}
