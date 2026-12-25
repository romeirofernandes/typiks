// Two hands made of letters. From "Almost" on backdrops.fun, MIT, Copyright (c) 2026 Palak Sharma.
// Changed: each hand has its own colour, and how far it reaches is up to whoever draws it.
const SHARP = 3;
const LETTERS = "=+*#%01x===---/:;.-<>~^!{}[]@$";
const SHAPES = {
  left: [
    "M-105 71 Q50 61 106 75 Q146 89 188 96 Q223 96 238 129 L274 158 L287 196 Q297 216 292 228 L298 256 Q295 264 282 258 L274 250 Q272 265 259 258 L247 226 L230 192 L224 196 L234 231 Q238 247 218 253 L195 256 Q182 254 188 239 Q189 230 176 222 Q148 193 111 193 Q87 193 73 165 Q58 140 7 183 L-105 254Z",
    "M-40 158 Q54 109 112 138 Q81 117 37 123Z M59 153 Q110 158 164 188 Q96 157 91 128Z M144 177 Q171 201 211 204 L225 240 Q206 225 188 232Z M183 249 L208 245 L228 235 L222 263Z M262 199 L277 223 L279 259 L271 245Z M106 85 Q144 109 199 112 L168 121Z",
  ],
  finger: [
    "M158 147 Q181 111 234 128 L282 144 Q296 148 305 166 L335 215 Q339 225 320 224 Q311 224 304 214 L278 182 Q266 175 246 174 L213 168 Q180 176 158 147Z",
    "M167 145 Q200 142 246 165 L279 171 L306 205 L270 182 L205 175Z M219 132 L248 145 L269 150 L244 148Z",
  ],
  right: [
    "M841 139 L690 159 Q624 160 581 180 L543 194 L547 230 Q535 242 514 256 Q503 268 522 282 Q514 297 522 316 L524 341 Q542 348 546 330 Q559 350 565 331 L576 302 L597 278 Q585 298 585 316 Q587 343 604 338 Q615 334 614 313 L623 291 Q659 290 693 257 Q709 245 733 246 L841 256Z",
    "M543 240 L591 198 Q586 221 556 242 L523 265Z M510 270 L544 270 L580 249 L565 267 L542 280 L520 285Z M518 286 L550 285 L540 294 L547 344 L539 338 L531 299Z M547 322 L553 290 L590 268 L566 295Z M577 253 L629 267 L661 257 L615 278Z M590 301 L617 289 L609 331 L608 302Z M611 206 Q685 190 746 190 L681 200Z",
  ],
  point: [
    "M629 171 Q592 181 558 182 L483 182 Q455 189 433 196 Q417 201 428 211 Q437 220 461 215 L479 211 L537 218 Q553 238 580 228 L606 201Z",
    "M423 206 L456 201 L487 204 L529 204 L478 208 L449 212Z M532 198 L556 222 L580 218 L554 230Z M548 202 L573 217 L589 199 L576 208Z",
  ],
};

export class Hands {
  constructor(canvas, mine, theirs) {
    Object.assign(canvas, { width: 736 * SHARP, height: 414 * SHARP });
    this.ctx = canvas.getContext("2d");
    let seed = 674;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const layer = ([shape, shade], color) => {
      const tile = Object.assign(document.createElement("canvas"), { width: 960 * SHARP, height: 414 * SHARP });
      const g = tile.getContext("2d");
      g.scale(SHARP, SHARP);
      g.translate(110, 0);
      g.clip(new Path2D(shape));
      g.font = "3.3px monospace";
      g.fillStyle = color;
      for (let y = 45; y < 360; y += 3.45) {
        const row = 0.69 + 0.85 * random();
        for (let x = -105 + random() * 2; x < 838; x += 1.9) {
          g.globalAlpha = Math.min(1, row * (0.35 + random() * 0.94) * (0.86 + 0.14 * Math.sin(x * 0.047 + y * 0.1)));
          g.fillText(LETTERS[Math.floor(random() * LETTERS.length)], x, y);
        }
      }
      g.globalAlpha = 0.65;
      g.globalCompositeOperation = "destination-out";
      g.fill(new Path2D(shade));
      return tile;
    };
    this.left = layer(SHAPES.left, mine);
    this.finger = layer(SHAPES.finger, mine);
    this.right = layer(SHAPES.right, theirs);
    this.point = layer(SHAPES.point, theirs);
  }

  /** How far each hand reaches: 0 is resting, 1 is almost touching. */
  draw(mine, theirs) {
    const { ctx } = this;
    const paint = (tile, x = 0, y = 0, angle = 0) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.translate(-x, -y);
      ctx.drawImage(tile, -110, 0, 960, 414);
      ctx.restore();
    };
    const hand = (dx, dy, x, y, angle, parts) => {
      ctx.save();
      ctx.translate(dx + x, dy + y);
      ctx.rotate(angle);
      ctx.translate(-x, -y);
      parts();
      ctx.restore();
    };
    ctx.setTransform(SHARP, 0, 0, SHARP, 0, 0);
    ctx.clearRect(0, 0, 736, 414);
    hand(39 * mine, -mine, 64, 135, -0.017 * mine, () => {
      paint(this.left);
      paint(this.finger, 212, 150, -0.054 * mine);
    });
    hand(-42 * theirs, 2 * theirs, 665, 212, -0.006 * theirs, () => {
      paint(this.right);
      paint(this.point, 576, 201, -0.017 * theirs);
    });
  }
}
