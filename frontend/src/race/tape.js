import { Letters, wordAt } from "./letters";
import { TAPE, THEIRS, toward } from "./motion";
import { between, layOut } from "./text-layout";

const LINE = 1.5; // line height, in letters

const box = (parent, className) => {
  const node = parent.appendChild(document.createElement("div"));
  node.className = className;
  return node;
};

/**
 * One line of text. Your caret never moves; the text slides under it.
 * Theirs is on the same line, or on a line of its own below yours (`lane`). `band` fills the distance between you.
 */
export class Tape {
  constructor(root, text, { lane, band, flag }) {
    this.root = root;
    this.text = text;
    this.flag = flag;
    this.mine = this.theirs = this.count = 0;
    this.view = box(root, "race-tape");
    this.band = band && flag ? box(this.view, "race-band") : null; // first, so it is behind the letters
    this.letters = new Letters(this.view, text);
    this.lane = lane ? new Letters(this.view, text, "race-letters race-lane") : null;
    this.rivalCaret = flag ? box(this.view, "race-caret race-caret-rival") : null;
    this.caret = box(this.view, "race-caret"); // last, so yours is on top when you are level
  }

  /** With `rest`, your caret starts that far from the left and walks to its usual place before the text starts sliding. */
  resize(width, height, { size, rest } = {}) {
    const phone = width < 640;
    this.width = width;
    this.size = size ?? Math.min(phone ? 34 : 60, Math.max(28, width * (phone ? 0.088 : 0.044)));
    this.rest = rest ?? Infinity;
    this.anchor = width * (phone ? 0.32 : 0.38);
    this.line = this.size * LINE;
    const style = getComputedStyle(this.root);
    this.layout = layOut(this.text, { size: this.size, family: style.fontFamily, weight: 450 });
    this.top = Math.round((height - this.line * (this.lane ? 2.25 : 1)) / 2);
    this.laneTop = this.top + this.line * 1.25;
    this.view.style.fontSize = `${this.size}px`;
    this.view.style.lineHeight = `${this.line}px`;
    this.letters.setLayout(this.layout);
    this.lane?.setLayout(this.layout);
    this.caret.style.height = `${this.line}px`;
    this.caretAt = null; // the line may have moved up or down
    if (this.rivalCaret) this.rivalCaret.style.height = `${this.line}px`;
    if (this.band) this.band.style.height = `${this.line}px`;
    this.place();
  }

  /** Straight away, not on the next frame: the letter you just typed has to answer. */
  setMine(count) {
    this.count = count;
    this.letters.setDone(count);
  }

  setTheirs(count) {
    this.lane?.setDone(count);
    this.rivalCount = count;
  }

  frame(dt) {
    this.mine += (this.count - this.mine) * toward(TAPE, dt);
    this.theirs += ((this.rivalCount ?? 0) - this.theirs) * toward(THEIRS, dt);
    this.place();
  }

  place() {
    const { x, words } = this.layout;
    const scroll = between(x, this.mine);
    const caret = Math.min(this.anchor, this.rest + scroll);
    const left = caret - scroll;
    if (caret !== this.caretAt) this.caret.style.transform = `translate3d(${caret}px, ${this.top}px, 0)`;
    this.caretAt = caret;
    this.letters.root.style.transform = `translate3d(${left}px, ${this.top}px, 0)`;
    if (this.lane) this.lane.root.style.transform = `translate3d(${left}px, ${this.laneTop}px, 0)`;
    // a screen of words either side is on the page, so one is always there before it slides in
    const here = wordAt(words, this.count);
    let first = here;
    let last = here;
    while (first > 0 && words[first].x > scroll - this.anchor - 40) first -= 1;
    while (last < words.length - 1 && words[last].x < scroll + this.width - this.anchor + 240) last += 1;
    this.letters.show(first, last);
    this.lane?.show(first, last);
    if (!this.rivalCaret) return;

    const at = left + between(x, this.theirs);
    const seen = Math.max(18, Math.min(this.width - 18, at));
    const y = this.lane ? this.laneTop : this.top;
    this.rivalCaret.style.transform = `translate3d(${at}px, ${y}px, 0)`;
    this.flag.style.transform = `translate3d(${seen}px, ${this.lane ? y + this.line : y}px, 0)`;
    if (!this.band) return;
    this.band.dataset.lead = seen < this.anchor ? "me" : "rival";
    this.band.style.transform = `translate3d(${Math.min(seen, this.anchor)}px, ${this.top}px, 0) scaleX(${Math.abs(seen - this.anchor)})`;
  }

  destroy() {
    this.view.remove();
  }
}
