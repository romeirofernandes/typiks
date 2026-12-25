import {
  CatmullRomCurve3, CylinderGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3,
} from "three";
import { drawFace, GLOW } from "./crt-face";
import { edge, loft, paintTexture, taper } from "./geometry";
import { clamp } from "./motion";

/** Middle of the body above the feet, and half its height. The body tumbles around this point. */
export const BODY = { mid: 1.92, half: 1.34, w: 2.8 };

const LOOKS = {
  you: { shell: "#cbdc56", trim: "#8fa02c", shoe: "#f1ede1", sole: "#c9c4b4" },
  rival: { shell: "#ea4a2c", trim: "#a8230f", shoe: "#26282e", sole: "#121317" },
};
const [TW, TH] = [576, 432];
const SCREEN = { w: 2.12, h: 1.59 };

const satin = (color, extra) => new MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.22, ...extra });

/** Rounded front, one soft waist, and the tube tucking in behind: a single skin, so nothing facets. */
function shell() {
  const front = { w: BODY.w, h: BODY.half * 2, r: 0.52 };
  return loft([
    ...edge({ z: -1.62, w: 1.62, h: 1.42, r: 0.42, y: 0 }, 0.2, -1),
    { z: -1.1, w: 1.8, h: 1.6, r: 0.46 },
    { z: -0.98, w: 1.92, h: 1.72, r: 0.48 },
    { z: -0.86, w: 2.16, h: 1.98, r: 0.5 },
    { z: -0.76, w: 2.42, h: 2.27, r: 0.52 },
    { z: -0.66, w: 2.62, h: 2.49, r: 0.53 },
    { z: -0.54, w: 2.75, h: 2.63, r: 0.53 },
    { z: -0.4, w: BODY.w, h: BODY.half * 2, r: 0.52 },
    ...edge({ z: 0.95, ...front }, 0.17),
  ]);
}

export function makeFighter(who) {
  const look = LOOKS[who];
  const root = new Group(); // turns around the middle of the body
  const body = new Group(); // stands on its feet
  root.add(body);
  const mesh = (geometry, material, parent = body) => {
    const part = new Mesh(geometry, material);
    part.castShadow = true;
    part.receiveShadow = true;
    parent.add(part);
    return part;
  };
  const plastic = satin(look.shell);
  const trim = satin(look.trim, { roughness: 0.5, clearcoat: 0.3 });
  const dark = new MeshStandardMaterial({ color: "#0c0d10", roughness: 0.55 });
  const cream = satin("#efeadc", { roughness: 0.35 });

  mesh(shell(), plastic).position.y = BODY.mid;

  // the screen: a dark gasket, then glass that bulges like a tube
  const cy = BODY.mid + 0.2;
  const gasket = mesh(loft(edge({ z: 0.985, w: SCREEN.w + 0.2, h: SCREEN.h + 0.2, r: 0.4 }, 0.05)), new MeshPhysicalMaterial({ color: "#0d0e11", roughness: 0.3, clearcoat: 0.6 }));
  gasket.position.y = cy;
  const glass = loft(edge({ z: 0.99, w: SCREEN.w, h: SCREEN.h, r: 0.33 }, 0.02), { dome: 0.13 });
  const uv = new Float32Array(glass.attributes.position.count * 2);
  for (let i = 0; i < uv.length / 2; i += 1) {
    uv[i * 2] = glass.attributes.position.getX(i) / SCREEN.w + 0.5;
    uv[i * 2 + 1] = glass.attributes.position.getY(i) / SCREEN.h + 0.5;
  }
  glass.setAttribute("uv", new (glass.attributes.position.constructor)(uv, 2));
  const picture = paintTexture(TW, TH);
  const screen = mesh(glass, new MeshPhysicalMaterial({
    color: "#07080a", roughness: 0.09, clearcoat: 1, clearcoatRoughness: 0.03, emissive: "#ffffff", emissiveMap: picture, emissiveIntensity: 1.05, envMapIntensity: 3.2,
  }));
  screen.position.y = cy;
  screen.castShadow = false;

  // chin: speaker slots, two knobs, a power light
  const slot = loft([...edge({ z: 0, w: 0.07, h: 0.25, r: 0.034 }, 0.01)]);
  for (let i = 0; i < 5; i += 1) mesh(slot, dark).position.set(-0.98 + i * 0.145, BODY.mid - 0.98, 0.957);
  for (const [x, material] of [[0.56, trim], [0.93, cream]]) {
    const knob = mesh(loft(edge({ z: 0.13, w: 0.27, h: 0.27, r: 0.135 }, 0.045)), material);
    knob.position.set(x, BODY.mid - 0.98, 0.94);
    knob.scale.z = 1;
    const collar = mesh(new CylinderGeometry(0.135, 0.15, 0.14, 40), material);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(x, BODY.mid - 0.98, 0.985);
    const tick = mesh(loft(edge({ z: 0, w: 0.03, h: 0.1, r: 0.014 }, 0.005)), dark);
    tick.position.set(x, BODY.mid - 0.93, 1.074);
  }
  // cooling slots down both cheeks
  const vent = loft(edge({ z: 0, w: 0.6, h: 0.06, r: 0.029 }, 0.01));
  for (const side of [-1, 1]) for (let i = 0; i < 4; i += 1) {
    const cut = mesh(vent, dark);
    cut.rotation.y = (side * Math.PI) / 2;
    cut.position.set(side * (BODY.w / 2 + 0.002), BODY.mid + 0.36 - i * 0.16, 0.18);
  }

  // stubby legs in soft shoes
  const feet = [-1, 1].map((side) => {
    const foot = new Group();
    const leg = mesh(new CylinderGeometry(0.17, 0.17, 0.6, 28), trim, foot);
    leg.position.y = 0.52;
    const upper = mesh(loft([
      { z: 0.07, w: 0.74, h: 1, r: 0.36 }, { z: 0.12, w: 0.78, h: 1.04, r: 0.38 }, { z: 0.2, w: 0.77, h: 1.02, r: 0.38 },
      { z: 0.28, w: 0.7, h: 0.92, r: 0.34 }, { z: 0.34, w: 0.58, h: 0.76, r: 0.28 }, { z: 0.38, w: 0.42, h: 0.54, r: 0.2 },
    ], { dome: 0.02 }), satin(look.shoe, { roughness: 0.5 }), foot);
    const sole = mesh(loft([...edge({ z: 0, w: 0.8, h: 1.06, r: 0.39 }, 0.03, -1), ...edge({ z: 0.1, w: 0.8, h: 1.06, r: 0.39 }, 0.03)]), satin(look.sole, { roughness: 0.6, clearcoat: 0 }), foot);
    for (const part of [upper, sole]) { part.rotation.x = -Math.PI / 2; part.position.z = 0.14; }
    foot.position.x = side * 0.68;
    body.add(foot);
    return foot;
  });

  // rabbit ears for you, horns for the rival
  const crown = [];
  if (who === "you") {
    const chrome = new MeshStandardMaterial({ color: "#e9e9ec", metalness: 1, roughness: 0.18 });
    const base = mesh(new SphereGeometry(0.24, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), new MeshPhysicalMaterial({ color: "#15161a", roughness: 0.35, clearcoat: 0.6 }));
    base.position.set(0, BODY.mid + BODY.half - 0.03, 0);
    base.scale.y = 0.75;
    for (const [lean, length, tip] of [[0.44, 1.08, "#ee3f22"], [-0.4, 0.86, "#f1ede1"]]) {
      const rod = new Group();
      mesh(new CylinderGeometry(0.024, 0.036, length, 14), chrome, rod).position.y = length / 2;
      mesh(new SphereGeometry(0.115, 32, 24), satin(tip, { roughness: 0.28 }), rod).position.y = length;
      rod.position.set(0, BODY.mid + BODY.half + 0.06, 0);
      rod.userData.lean = lean;
      body.add(rod);
      crown.push(rod);
    }
  } else {
    const horn = new MeshPhysicalMaterial({ color: "#efe6d0", roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.3 });
    for (const side of [-1, 1]) {
      const curve = new CatmullRomCurve3([[0, -0.16, 0], [side * 0.03, 0.12, 0], [side * 0.2, 0.42, 0.02], [side * 0.24, 0.7, 0.06], [side * 0.14, 0.98, 0.12]].map((p) => new Vector3(...p)));
      const tusk = mesh(taper(curve, (t) => 0.24 * (1 - t) ** 0.62 + 0.004, { along: 40, around: 28 }), horn);
      tusk.position.set(side * 0.84, BODY.mid + BODY.half - 0.03, 0.1);
      const cuff = mesh(new TorusGeometry(0.25, 0.055, 18, 44), trim);
      cuff.rotation.x = Math.PI / 2;
      cuff.rotation.y = side * 0.12;
      cuff.position.set(side * 0.85, BODY.mid + BODY.half + 0.01, 0.1);
    }
  }

  const paint = (pose) => {
    const { ctx } = picture.userData;
    const unit = TW / SCREEN.w;
    const off = pose.off ?? 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, TW, TH);
    ctx.setTransform(unit, 0, 0, unit, TW / 2, TH / 2);
    if (off < 0.98) {
      // an old tube switching off: the picture squashes to a line, then the line to a dot
      ctx.save();
      ctx.scale(1 + off * 0.15, 1 - off);
      drawFace(ctx, { who, ...pose });
      ctx.restore();
    }
    if (off > 0.4) {
      ctx.beginPath();
      ctx.roundRect(-0.62 + off * 0.42, -0.04, 1.24 - off * 0.84, 0.07, 0.035);
      ctx.fillStyle = GLOW[who];
      ctx.fill();
    }
    // scanlines, just enough to read as a tube
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "rgb(0 0 0 / 0.1)";
    for (let y = 0; y < TH; y += 6) ctx.fillRect(0, y, TW, 2);
    // the room in the glass: a soft window across the top left
    const sheen = ctx.createLinearGradient(0, 0, TW * 0.62, TH * 0.9);
    sheen.addColorStop(0, "rgb(190 205 230 / 0.34)");
    sheen.addColorStop(0.45, "rgb(190 205 230 / 0.1)");
    sheen.addColorStop(0.46, "rgb(190 205 230 / 0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, TW, TH);
    picture.needsUpdate = true;
  };

  return {
    root,
    set(pose) {
      const { x, y = 0, turn = 0, squash = 0, steps = [0, 0], sway = 0, crush = 0 } = pose;
      root.position.set(x, y + BODY.mid, 0);
      root.rotation.z = -turn;
      body.position.y = -BODY.mid;
      body.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
      feet.forEach((foot, i) => {
        foot.position.y = steps[i];
        foot.rotation.x = -clamp(steps[i] * 1.2, 0, 0.5);
      });
      for (const rod of crown) {
        // flattened under its own weight once it lands on them
        rod.rotation.z = rod.userData.lean - sway + crush * (Math.sign(rod.userData.lean) * 1.5 - rod.userData.lean + sway);
      }
      paint(pose);
    },
  };
}
