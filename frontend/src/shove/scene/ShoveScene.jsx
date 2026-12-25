import {
  BufferAttribute, BufferGeometry, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, ShadowMaterial, Shape, SpotLight, Sprite, SpriteMaterial, Vector3, Euler,
} from "three";
import { BODY, makeFighter } from "./crt";
import { edge, loft, paintTexture } from "./geometry";
import { makeContours } from "./contours";
import { approach, clamp, smooth } from "./motion";
import { aim, frameTo, region, useStage } from "./stage";

const HALF = 5.6; // half the desk
const APART = 1.9; // half the distance between them before the race
const TOUCH = 1.5; // and once they lean in
const FLOOR = -4.7;
const THICK = 0.42;

// The knockout, in seconds after the race ends.
const EDGE = 0.4; // shoved to the edge
const TIP = 1.2; // done wobbling, over it goes
const AIR = 0.85;
const LAND = TIP + AIR;
const DROP = -FLOOR + (BODY.mid - BODY.half); // it lands on its head
const HORNS = 0.42; // as deep as the rival’s horns let it

/** Where the loser is `k` seconds after the end. `dir` is the side it falls off: 1 right, -1 left. */
function knockout(k, dir, from, drop) {
  if (k < EDGE) return { x: from + (dir * HALF - from) * smooth(k / EDGE), y: 0, turn: dir * 0.16 * (k / EDGE), mood: "worried", kick: 0.4 };
  if (k < TIP) {
    const p = (k - EDGE) / (TIP - EDGE);
    return { x: dir * (HALF + 0.12 + p * 0.25), y: 0, turn: dir * (0.16 + Math.sin(p * Math.PI * 3) * 0.17 + p * 0.22), mood: "scared", kick: 1 };
  }
  const air = Math.min(1, (k - TIP) / AIR);
  const after = Math.max(0, k - LAND);
  // one small bounce, then it stays put
  const bounce = after < 0.36 ? Math.sin((after / 0.36) * Math.PI) * 0.55 : 0;
  return {
    x: dir * (HALF + 0.37 + air * 2.1 + Math.min(1, after / 0.36) * 0.35),
    y: -drop * air * air + bounce,
    turn: dir * (0.38 + (Math.PI - 0.38 + 0.1) * air - (after ? Math.exp(-after * 7) * Math.sin(after * 22) * 0.16 : 0)),
    squash: after && after < 0.12 ? 0.12 * (1 - after / 0.12) : 0,
    mood: after ? "dead" : "scared",
    crack: after > 0,
    crush: Math.min(1, after * 12),
    kick: after ? Math.max(0, 0.45 - after * 0.2) : 1,
  };
}

function makeDesk(half) {
  const desk = new Group();
  const [w, d] = [half * 2, 4.2];
  const top = new Mesh(
    loft([...edge({ z: -THICK, w, h: d, r: 0.62 }, 0.09, -1), ...edge({ z: 0, w, h: d, r: 0.62 }, 0.09)]),
    new MeshPhysicalMaterial({ color: "#c6bfb0", roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.5, envMapIntensity: 0.6 })
  );
  top.rotation.x = -Math.PI / 2;
  desk.add(top);
  const steel = new MeshStandardMaterial({ color: "#3a3d47", metalness: 0.4, roughness: 0.45 });
  const h = -FLOOR - THICK;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new Mesh(new CylinderGeometry(0.15, 0.1, h, 28), steel);
    leg.position.set(sx * (half - 0.75), -THICK - h / 2, sz * 1.45);
    leg.rotation.set(sz * -0.05, 0, sx * 0.05);
    desk.add(leg);
  }
  desk.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  return desk;
}

function starGeometry() {
  const shape = new Shape();
  for (let i = 0; i < 10; i += 1) {
    const [a, r] = [(i * Math.PI) / 5 + Math.PI / 2, i % 2 ? 0.1 : 0.2];
    shape[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  return new ExtrudeGeometry(shape, { depth: 0.04, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4 }).center();
}

const BITS = 34;
function build({ renderer, scene, camera, m, studio }) {
  camera.fov = 17;
  studio({ walls: "#1c1e24", top: "#fffaf0", left: "#e8f0ff", right: "#ffe2d6", power: 0.42 });

  // one lamp over the desk
  const key = new SpotLight("#fff0da", 2.9, 0, 0.5, 1, 0);
  key.position.set(-9, 21, 11);
  key.target.position.set(1, -2, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5;
  key.shadow.blurSamples = 20;
  key.shadow.bias = -0.0012;
  key.shadow.normalBias = 0.05;
  Object.assign(key.shadow.camera, { near: 8, far: 50 });
  scene.add(key, key.target);
  const rim = new DirectionalLight("#cfe0ff", 0.9);
  rim.position.set(8, 6, -9);
  scene.add(rim);

  // a soft light by the camera, so the faces are never in the dark
  const fill = new DirectionalLight("#ffffff", 0.8);
  fill.position.set(1, 3, 12);
  scene.add(fill);

  const contours = makeContours();
  const floor = new Mesh(new PlaneGeometry(90, 90), new ShadowMaterial({ opacity: 0.6 })); // only there to catch shadows
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR;
  floor.receiveShadow = true;
  scene.add(contours.mesh, floor);

  const desks = { landing: makeDesk(HALF), signup: makeDesk(3.8), signin: makeDesk(2.35) };
  Object.values(desks).forEach((desk) => scene.add(desk));
  const plate = paintTexture(1024, 96);
  const nameplate = new Mesh(new PlaneGeometry(5, 5 * (96 / 1024)), new MeshBasicMaterial({ map: plate, transparent: true, depthWrite: false }));
  nameplate.position.set(0, -THICK / 2, 2.106);
  desks.signup.add(nameplate);

  const you = makeFighter("you");
  const rival = makeFighter("rival");
  scene.add(you.root, rival.root);

  const stars = [0, 1, 2].map(() => {
    const star = new Mesh(starGeometry(), new MeshPhysicalMaterial({ color: "#ffc21f", roughness: 0.25, metalness: 0.35, clearcoat: 1, emissive: "#7a4a00", emissiveIntensity: 0.5 }));
    scene.add(star);
    return star;
  });

  // glass off the broken screen, and a breath of dust
  const chip = new BufferGeometry();
  chip.setAttribute("position", new BufferAttribute(new Float32Array([-0.1, -0.06, 0, 0.12, -0.03, 0, 0, 0.13, 0.02]), 3));
  chip.computeVertexNormals();
  const glass = new InstancedMesh(chip, new MeshPhysicalMaterial({ color: "#dfe9f2", roughness: 0.05, metalness: 0.2, side: 2, transparent: true, opacity: 0.85 }), BITS);
  glass.frustumCulled = false;
  scene.add(glass);
  const seeds = Array.from({ length: BITS }, (_, i) => {
    const r = (n) => { const s = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s); };
    return { a: r(1) * Math.PI * 2, out: 1.2 + r(2) * 3.2, up: 2.5 + r(3) * 5, spin: r(4) * 14, size: 0.5 + r(5) * 1.1 };
  });
  const puff = paintTexture(128, 128, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgb(150 154 168 / 0.5)");
    g.addColorStop(1, "rgb(150 154 168 / 0)");
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
  });
  const dust = Array.from({ length: 10 }, () => {
    const cloud = new Sprite(new SpriteMaterial({ map: puff, transparent: true, depthWrite: false }));
    scene.add(cloud);
    return cloud;
  });
  const [matrix, turnBit, place, size, euler] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3(), new Euler()];

  // everything is still showing here, so all of it gets ready now instead of hitching when the loser lands
  renderer.compile(scene, camera);

  return (live, clock) => {
    const { landing, view, run, field, lead, name, error, pending, thumbs } = live;
    const { w, h, t, dt, still } = clock;
    const r = region(landing, w, h);
    const running = run.status === "running";
    const done = run.status === "done";
    const dir = run.won ? 1 : -1;

    m.ko = done ? (still ? 9 : (m.ko ?? 0) + dt) : 0;
    const k = m.ko;
    if (run.index !== m.index) {
      if (run.index > (m.index ?? 0)) {
        m.push = 1;
      }
      m.index = run.index;
    }
    m.push = approach(m.push ?? 0, 0, 9, dt);
    const ahead = running ? lead() : 0;
    if (!done) {
      const spot = running ? clamp(ahead * 0.17, -2.5, 2.5) : 0;
      m.spot = still ? spot : approach(m.spot ?? 0, spot, 8, dt);
      const gap = running ? TOUCH : APART;
      m.gap = still ? gap : approach(m.gap ?? APART, gap, 14, dt);
    }

    const blink = !still && t % 3.4 < 0.13 ? 0.95 : 0;
    const stamp = (phase) => (running ? [Math.max(0, Math.sin(t * 15 + phase)) * 0.2, Math.max(0, -Math.sin(t * 15 + phase)) * 0.2] : [0, 0]);
    const breath = Math.sin(t * 2.6) * 0.012;
    const strain = running ? Math.sin(t * 40) * 0.015 : 0;
    const a = { x: m.spot - m.gap + strain, turn: 0, look: [0.8, 0], blink, t, mood: "calm", squash: breath, sway: Math.sin(t * 2.6) * 0.04, steps: stamp(0) };
    const b = { x: m.spot + m.gap - strain, turn: 0, look: [-0.9, 0], blink: 0, t, mood: "calm", squash: -breath, sway: 0, steps: stamp(1.6) };

    if (landing && run.status === "idle") {
      // bouncing on the spot, the rival tapping a foot
      const hop = still ? 0 : Math.max(0, Math.sin(t * 5.2)) * (t % 5 < 2.4 ? 1 : 0);
      a.y = hop * 0.18;
      a.sway -= hop * 0.12;
      b.steps = [0, Math.max(0, Math.sin(t * 9)) * 0.12];
    }
    if (running) {
      a.blink = 0;
      a.turn = 0.08 + m.push * 0.09;
      a.sway = -0.15 - m.push * 0.35;
      a.mood = run.wrong || ahead < -3 ? "worried" : "effort";
      a.x += m.push * 0.08; // every key is a shoulder barge
      b.turn = -0.08 - Math.max(0, Math.sin(t * 11)) * 0.04;
      b.mood = ahead > 4 ? "worried" : "effort";
      b.x += m.push * 0.12;
    }
    if (done) {
      const [win, lose] = run.won ? [a, b] : [b, a];
      const fall = knockout(k, dir, m.spot + dir * m.gap, run.won ? DROP - HORNS : DROP);
      Object.assign(lose, fall, { look: k > TIP ? [0, 0.6] : [-dir, 0], sway: k < LAND ? -dir * 0.5 : 0, blink: 0 });
      lose.steps = [0, 1].map((i) => Math.sin(t * 20 + i * 2.4) * 0.16 * fall.kick);
      const start = m.spot - dir * m.gap;
      win.x = start + (dir * (HALF - 3.1) - start) * smooth(Math.min(1, k / EDGE));
      const pushing = k < EDGE;
      const party = k > LAND + 0.35;
      win.turn = dir * (pushing ? 0.16 : 0.1);
      win.look = [dir * 0.9, party || pushing ? 0 : 0.9];
      win.mood = pushing ? "effort" : party ? "happy" : "smug";
      if (party && !still) {
        const beat = (k - LAND - 0.35) * 6.5;
        const hop = Math.abs(Math.sin(beat));
        Object.assign(win, { y: hop * 0.5, squash: (1 - hop) * 0.06, turn: Math.sin(beat) * 0.12, steps: [hop * 0.12, hop * 0.12] });
      } else if (party) win.turn = 0;
    }
    if (!landing) {
      a.x = view === "signup" ? -1.8 : -0.3;
      b.x = 1.95;
      a.look = { username: [0.9, 0.2], email: [0.9, 0.35], password: [0, 0] }[field.name] ?? [Math.sin(t * 0.7) * 0.5, 0];
      m.off = still ? Number(field.name === "password") : approach(m.off ?? 0, field.name === "password" ? 1 : 0, 12, dt);
      a.off = m.off;
      if (error) a.mood = "worried";
      else if (pending) a.mood = "effort";
      else if (field.name && field.length > 2) a.mood = "happy";
      b.look = [-0.9, field.name === "password" ? 0.5 : 0];
      if (field.name === "password") b.mood = "smug"; // it tries to look
      if (view === "signin") {
        // still lying where you left it
        Object.assign(b, { x: 2.35 + 2.3, y: HORNS - DROP, turn: Math.PI + 0.1, mood: "dead", crack: true, look: [0, 0], squash: 0, steps: [Math.max(0, Math.sin(t * 2.2)) * 0.1, 0] });
      }
    }
    you.set(a);
    rival.set(b);
    for (const key in desks) desks[key].visible = key === view;

    if (name !== m.name) {
      m.name = name;
      const { ctx } = plate.userData;
      ctx.clearRect(0, 0, 1024, 96);
      ctx.font = "700 70px 'Rubik Variable', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#23252b";
      ctx.fillText(name, 512, 70);
      plate.needsUpdate = true;
    }

    // stars around whoever is on its head
    const down = landing ? (done ? (run.won ? b : a) : null) : view === "signin" ? b : null;
    const dizzy = down && (!landing || k > LAND + 0.4);
    stars.forEach((star, i) => {
      star.visible = Boolean(dizzy);
      if (!dizzy) return;
      const angle = t * 2.4 + (i * Math.PI * 2) / 3;
      star.position.set(down.x + Math.cos(angle) * 1.3, FLOOR + BODY.half * 2 + 1.35 + Math.sin(t * 3 + i) * 0.08, Math.sin(angle) * 1.1);
      star.rotation.set(0.2, -0.6 + Math.sin(angle * 1.5) * 0.5, 0.2);
    });

    const p = k - LAND;
    const burst = landing && done && p > 0 && p < 1.3 && !still;
    glass.visible = burst;
    dust.forEach((cloud, i) => {
      cloud.visible = burst;
      if (!burst) return;
      const out = 1.2 + (1 - Math.exp(-p * 4)) * (1.6 + (i % 3) * 0.5);
      const angle = (i / 10) * Math.PI * 2;
      cloud.position.set(down.x + Math.cos(angle) * out, FLOOR + (1.1 + p * 1.6) * 0.62, Math.sin(angle) * out * 0.8);
      cloud.scale.setScalar(1.1 + p * 1.6);
      cloud.material.opacity = Math.max(0, 0.75 - p * 0.75);
    });
    if (burst) {
      seeds.forEach((bit, i) => {
        const y = Math.max(FLOOR + 0.02, FLOOR + 0.9 + bit.up * p - 9 * p * p);
        const travel = Math.min(p, 0.75) * bit.out;
        place.set(down.x + Math.cos(bit.a) * travel, y, 0.9 + Math.sin(bit.a) * travel);
        turnBit.setFromEuler(euler.set(bit.spin * Math.min(p, 0.8), bit.spin * p * 0.7, bit.a));
        glass.setMatrixAt(i, matrix.compose(place, turnBit, size.setScalar(bit.size * clamp((1.3 - p) * 4, 0, 1))));
      });
      glass.instanceMatrix.needsUpdate = true;
    }

    // the camera: everything that matters, inside the space the words leave
    const falling = landing && done && k > EDGE;
    const seen = `${view}${w}x${h}${falling ? dir : ""}`;
    // a phone is too narrow for the whole desk, so there the camera walks along with them
    const follow = landing && r.narrow && !falling;
    if (seen !== m.seen || (follow && running)) {
      m.seen = seen;
      const box = (x0, x1, y0, y1, z0 = -1.4, z1 = 1.2) => [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [[x, y, z0], [x, y, z1]]));
      const iso = [-0.62, 0.5, 1];
      let shot;
      if (view === "signin") shot = { points: [...box(-2.4, 1.2, 0, 4.2), ...box(3.2, 6.2, FLOOR, FLOOR + 4)], rect: r };
      else if (view === "signup") shot = { points: box(-3.8, 3.8, r.narrow ? -1.6 : -3, 4), rect: r };
      else if (falling) {
        const points = [...box(dir * (HALF - 4.6), dir * (HALF - 1.6), 0, 4.5), ...box(dir * (HALF + 0.9), dir * (HALF + 4.3), FLOOR, FLOOR + 3.6)];
        shot = { points, rect: r.narrow ? { x: w * 0.04, y: h * 0.19, w: w * 0.92, h: h * (thumbs ? 0.52 : 0.62) } : dir > 0 ? { x: w * 0.52, y: h * 0.14, w: w * 0.43, h: h * 0.7 } : { x: w * 0.26, y: h * 0.09, w: w * 0.5, h: h * 0.86 } };
      } else {
        shot = { points: box((follow ? m.spot : 0) - 3.4, (follow ? m.spot : 0) + 3.4, 0, 4.1), rect: thumbs ? { x: w * 0.04, y: h * 0.23, w: w * 0.92, h: h * 0.32 } : r.narrow ? { x: w * 0.05, y: h * 0.34, w: w * 0.9, h: h * 0.42 } : { x: w * 0.36, y: h * 0.12, w: w * 0.5, h: h * 0.6 } };
      }
      m.goal = frameTo(camera, { ...shot, dir: iso, w, h });
    }
    const thump = burst && p < 0.4 ? Math.sin(p * 80) * (0.4 - p) * 0.4 : 0;
    aim(camera, m, m.goal, falling ? 4 : 6, clock, thump);
    contours.update(camera, clock, {
      racing: running,
      push: m.push,
      words: landing && !r.narrow,
      from: done ? (run.won ? a : b).x : landing ? m.spot : view === "signin" ? a.x : 0,
      // the side that is ahead takes over the page, and a knockout takes all of it
      lean: done ? dir * 1.3 : running ? clamp(ahead / 14, -1, 1) * 0.6 : view === "signin" ? 1.3 : 0,
      blast: landing && done && k > EDGE && k < EDGE + 2 ? k - EDGE : -1,
    });
    renderer.render(scene, camera);
    return running || (done && k < LAND + 1.4) || m.push > 0.01;
  };
}

export default function ShoveScene({ live }) {
  const canvasRef = useStage(build, live);
  return <canvas ref={canvasRef} className="scene-canvas" aria-hidden="true" />;
}
