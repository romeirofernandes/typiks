// The faces on the two monitors, painted with 1 unit = 1 world unit and black = screen off.
export const GLOW = { you: "#dcf06a", rival: "#ffcfc2" };

const ellipse = (c, x, y, rx, ry, color, turn = 0) => {
  c.beginPath();
  c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), turn, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
};

function eye(c, side, { rx, ry, look, lid, slant, color, pupil }) {
  c.save();
  c.translate(side * 0.47 + look[0] * 0.1, -0.12 + look[1] * 0.08);
  c.beginPath();
  c.ellipse(0, 0, rx, Math.max(0.02, ry), 0, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
  c.clip();
  ellipse(c, look[0] * 0.12, look[1] * 0.14, pupil, pupil * 1.15, "#050607");
  ellipse(c, look[0] * 0.12 + pupil * 0.36, look[1] * 0.14 - pupil * 0.45, pupil * 0.36, pupil * 0.36, "#ffffff");
  if (lid > 0) {
    // a lid in the glass colour, tilted toward the nose when angry
    const y = -ry + lid * ry * 2;
    c.beginPath();
    c.moveTo(-0.6, -1);
    c.lineTo(0.6, -1);
    c.lineTo(0.6, y - side * slant);
    c.lineTo(-0.6, y + side * slant);
    c.fillStyle = "#000000";
    c.fill();
  }
  c.restore();
}

export function drawFace(c, { who, mood, look, blink, crack, t }) {
  const color = GLOW[who];
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.lineWidth = 0.12;
  const mean = who === "rival";

  const eyes = {
    calm: { rx: 0.27, ry: 0.36, lid: mean ? 0.34 : 0, slant: mean ? 0.13 : 0, pupil: 0.15 },
    effort: { rx: 0.28, ry: 0.32, lid: 0.34, slant: 0.14, pupil: 0.14 },
    worried: { rx: 0.29, ry: 0.36, lid: 0.16, slant: -0.12, pupil: 0.11 },
    scared: { rx: 0.33, ry: 0.42, lid: 0, slant: 0, pupil: 0.075 },
    smug: { rx: 0.28, ry: 0.32, lid: 0.46, slant: 0, pupil: 0.15 },
  }[mood];
  for (const side of [-1, 1]) {
    if (eyes) eye(c, side, { ...eyes, ry: eyes.ry * (1 - blink), look, color });
    else if (mood === "dead") {
      const x = side * 0.47;
      c.beginPath();
      c.moveTo(x - 0.19, -0.3); c.lineTo(x + 0.19, 0.08);
      c.moveTo(x + 0.19, -0.3); c.lineTo(x - 0.19, 0.08);
      c.stroke();
    } else {
      // happy arcs up, shut arcs down
      c.beginPath();
      if (mood === "happy") c.arc(side * 0.47, 0.02, 0.24, Math.PI * 1.08, Math.PI * 1.92);
      else c.arc(side * 0.47, -0.22, 0.24, Math.PI * 0.12, Math.PI * 0.88);
      c.stroke();
    }
  }
  if (!mean && ["calm", "happy", "shut"].includes(mood)) {
    c.globalAlpha = 0.45;
    for (const side of [-1, 1]) ellipse(c, side * 0.84, 0.24, 0.13, 0.08, "#ff8f78");
    c.globalAlpha = 1;
    c.fillStyle = color;
  }

  const mx = look[0] * 0.08;
  c.beginPath();
  if (mood === "happy") {
    c.moveTo(mx - 0.33, 0.22);
    c.quadraticCurveTo(mx, 0.28, mx + 0.33, 0.22);
    c.quadraticCurveTo(mx + 0.28, 0.66, mx, 0.66);
    c.quadraticCurveTo(mx - 0.28, 0.66, mx - 0.33, 0.22);
    c.fill();
    c.save();
    c.clip();
    ellipse(c, mx, 0.66, 0.2, 0.15, "#ff7a63");
    c.restore();
  } else if (mood === "scared") {
    c.ellipse(mx, 0.46, 0.14, 0.18 + Math.sin(t * 30) * 0.02, 0, 0, Math.PI * 2);
    c.fill();
  } else if (mood === "dead") {
    c.arc(mx, 0.62, 0.22, Math.PI * 1.15, Math.PI * 1.85);
    c.stroke();
    ellipse(c, mx + 0.14, 0.56, 0.08, 0.13, "#ff7a63", -0.3);
  } else if (mood === "effort" || mood === "worried" || (mean && mood !== "shut")) {
    // gritted teeth: square for you, pointed for the rival
    const wide = mood === "worried" ? 0.27 : 0.36;
    const tall = mood === "calm" ? 0.1 : 0.17;
    c.save();
    c.beginPath();
    c.roundRect(mx - wide, 0.42 - tall, wide * 2, tall * 2, 0.08);
    c.fill();
    c.clip();
    c.strokeStyle = "#000000";
    c.lineWidth = 0.04;
    c.beginPath();
    if (mean) {
      const n = 6;
      c.moveTo(mx - wide, 0.42 - tall);
      for (let i = 0; i <= n; i += 1) c.lineTo(mx - wide + (i * wide * 2) / n, 0.42 + (i % 2 ? tall * 0.8 : -tall * 0.8));
    } else {
      c.moveTo(mx - wide, 0.42);
      c.lineTo(mx + wide, 0.42);
      for (let i = 1; i < 4; i += 1) {
        c.moveTo(mx - wide + (i * wide) / 2, 0.42 - tall);
        c.lineTo(mx - wide + (i * wide) / 2, 0.42 + tall);
      }
    }
    c.stroke();
    c.restore();
  } else {
    c.arc(mx, 0.26, 0.2, Math.PI * 0.15, Math.PI * 0.85);
    c.stroke();
  }

  if (crack) {
    c.strokeStyle = "rgb(255 255 255 / 0.85)";
    c.lineWidth = 0.035;
    c.beginPath();
    for (const [a, l] of [[0.4, 0.9], [1.3, 0.55], [2.3, 1], [3.5, 0.6], [4.4, 0.8], [5.4, 0.7]]) {
      c.moveTo(0.55, -0.45);
      c.lineTo(0.55 + Math.cos(a) * l * 0.5, -0.45 + Math.sin(a + 0.25) * l * 0.5);
      c.lineTo(0.55 + Math.cos(a) * l, -0.45 + Math.sin(a) * l);
    }
    c.stroke();
  }
}
