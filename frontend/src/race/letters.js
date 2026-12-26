/** Only the words in sight are on the page. Each letter is a span, so a key press restyles exactly one of them. */
export class Letters {
  constructor(parent, text, className = "race-letters") {
    this.text = text;
    this.root = parent.appendChild(document.createElement("div"));
    this.root.className = className;
    this.words = new Map(); // index of the word -> its element
    this.done = 0;
  }

  setLayout(layout, lineHeight = 0) {
    this.lineHeight = lineHeight;
    this.layout = layout;
    this.root.replaceChildren();
    this.words.clear();
  }

  /** Put words first..last on the page and take the rest off. */
  show(first, last) {
    if (first === this.first && last === this.last && this.words.size) return;
    this.first = first;
    this.last = last;
    this.words.forEach((node, i) => {
      if (i >= first && i <= last) return;
      node.remove();
      this.words.delete(i);
    });
    for (let i = first; i <= last; i++) {
      if (this.words.has(i)) continue;
      const word = this.layout.words[i];
      const node = document.createElement("span");
      node.className = "race-word";
      node.style.transform = `translate(${word.x}px, ${word.line * this.lineHeight}px)`;
      for (let at = word.start; at < word.end; at++) {
        const letter = node.appendChild(document.createElement("span"));
        letter.textContent = this.text[at];
        if (at < this.done) letter.className = "done";
      }
      this.words.set(i, node);
      this.root.append(node);
    }
  }

  /** Everything before `count` has been typed. */
  setDone(count) {
    const from = Math.min(count, this.done);
    const to = Math.max(count, this.done);
    const typed = count > this.done;
    this.done = count;
    for (let i = from; i < to; i++) this.at(i)?.classList.toggle("done", typed);
  }

  at(index) {
    const i = wordAt(this.layout.words, index);
    return this.words.get(i)?.children[index - this.layout.words[i].start] ?? null;
  }
}

/** Which word a letter is in. The space after a word belongs to it. */
export function wordAt(words, index) {
  let low = 0;
  let high = words.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (words[middle].start <= index) low = middle;
    else high = middle - 1;
  }
  return low;
}
