import { box } from "./box";
import { Letters } from "./letters";
import { MINE, TAPE, THEIRS, toward } from "./motion";
import { layOut } from "./text-layout";

const LINES = 3;
const UNDER = 36; // room for a face below the last line

/** A few lines of text that stay where they are, with both carets in it. It moves up when you start on another line. */
export class Page {
  constructor(root, text, { flag }) {
    this.root = root;
    this.text = text;
    this.flag = flag;
    this.count = 0;
    this.rivalCount = 0;
    this.view = box(root, "race-page");
    this.sheet = box(this.view, "race-sheet");
    this.letters = new Letters(this.sheet, text);
    this.rivalCaret = flag ? box(this.sheet, "race-caret race-caret-rival") : null;
    this.caret = box(this.sheet, "race-caret");
  }

  resize(width, height, { size } = {}) {
    const phone = width < 640;
    this.size = size ?? Math.min(40, Math.max(phone ? 25 : 28, width * 0.028));
    this.line = Math.round(this.size * 1.62);
    const wide = Math.min(width - (phone ? 32 : 96), this.size * 27);
    this.left = (width - wide) / 2;
    this.top = Math.round((height - this.line * LINES) / 2);
    const style = getComputedStyle(this.root);
    this.layout = layOut(this.text, { size: this.size, family: style.fontFamily, weight: 450, width: wide });
    Object.assign(this.view.style, {
      left: `${this.left - 12}px`, top: `${this.top}px`, width: `${wide + 24}px`, height: `${this.line * LINES}px`,
      fontSize: `${this.size}px`, lineHeight: `${this.line}px`,
    });
    this.caret.style.height = `${this.line}px`;
    if (this.rivalCaret) this.rivalCaret.style.height = `${this.line}px`;
    this.letters.setLayout(this.layout, this.line);
    this.pen = this.spot(this.count);
    this.rivalPen = this.spot(this.rivalCount);
    this.scroll = this.scrollFor();
    this.place();
  }

  spot(index) {
    return { x: this.layout.x[index], line: this.layout.line[index] };
  }

  /** The line you are on stays in the middle, except the first. */
  scrollFor() {
    return Math.max(0, this.layout.line[this.count] - 1);
  }

  setMine(count) {
    this.count = count;
    this.letters.setDone(count);
  }

  setTheirs(count) {
    this.rivalCount = count;
  }

  move(pen, count, rate, dt) {
    const to = this.spot(count);
    // onto a new line in one step: sliding back across the page would drag the eye with it
    if (to.line !== pen.line) return Object.assign(pen, to);
    pen.x += (to.x - pen.x) * toward(rate, dt);
    return pen;
  }

  frame(dt) {
    this.move(this.pen, this.count, MINE, dt);
    this.move(this.rivalPen, this.rivalCount, THEIRS, dt);
    this.scroll += (this.scrollFor() - this.scroll) * toward(TAPE, dt);
    this.place();
  }

  place() {
    const { words } = this.layout;
    const top = Math.floor(this.scroll) - 1;
    const bottom = Math.ceil(this.scroll) + LINES;
    if (top !== this.shownTop || bottom !== this.shownBottom || !this.letters.words.size) {
      this.shownTop = top;
      this.shownBottom = bottom;
      const first = words.findIndex((word) => word.line >= top);
      const after = words.findIndex((word) => word.line > bottom);
      this.letters.show(first, after === -1 ? words.length - 1 : after - 1);
    }
    this.sheet.style.transform = `translate3d(12px, ${-this.scroll * this.line}px, 0)`;
    this.caret.style.transform = `translate3d(${this.pen.x}px, ${this.pen.line * this.line}px, 0)`;
    if (!this.rivalCaret) return;
    this.rivalCaret.style.transform = `translate3d(${this.rivalPen.x}px, ${this.rivalPen.line * this.line}px, 0)`;
    // their face goes above the text or below it. In between it would cover words you still have to read
    const row = this.rivalPen.line - this.scroll;
    const under = row > LINES - 0.5;
    this.flag.toggleAttribute("data-away", row >= 0.5 && !under);
    this.flag.style.transform = `translate3d(${this.left + this.rivalPen.x}px, ${this.top + (under ? LINES * this.line + UNDER : 0)}px, 0)`;
  }

  destroy() {
    this.flag?.removeAttribute("data-away");
    this.view.remove();
  }
}
