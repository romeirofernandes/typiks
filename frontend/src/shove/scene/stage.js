import { useEffect, useRef } from "react";
import {
  BackSide, Color, Mesh, MeshBasicMaterial, NeutralToneMapping, VSMShadowMap, PerspectiveCamera, PlaneGeometry,
  PMREMGenerator, Scene, SphereGeometry, Vector3, WebGLRenderer,
} from "three";
import { approach } from "./motion";

/** A photo studio to reflect: dark walls, one big softbox overhead, a strip on each side. */
function studio(renderer, { walls, top, left, right }) {
  const room = new Scene();
  room.add(new Mesh(new SphereGeometry(30, 32, 16), new MeshBasicMaterial({ color: walls, side: BackSide })));
  const panel = (color, power, w, h, x, y, z) => {
    const light = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) }));
    light.position.set(x, y, z);
    light.lookAt(0, 0, 0);
    room.add(light);
  };
  panel(top, 7, 16, 12, -3, 14, 5);
  panel(left, 4, 4, 15, -16, 5, 6);
  panel(right, 3, 3, 14, 16, 4, 3);
  panel(top, 1.2, 18, 5, 0, 4, 20);
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.03);
  pmrem.dispose();
  room.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return target;
}

/**
 * Point `camera` along `dir` so every one of `points` fits inside `rect` (screen pixels), centred there.
 * Returns numbers that can be eased, see `aim`.
 */
const [right, up, at] = [new Vector3(), new Vector3(), new Vector3()];
export function frameTo(camera, { points, dir, rect, w, h }) {
  const back = new Vector3(...dir).normalize();
  right.crossVectors(new Vector3(0, 1, 0), back).normalize();
  up.crossVectors(back, right);
  const centre = new Vector3();
  for (const p of points) centre.add(at.set(...p));
  centre.divideScalar(points.length);
  const local = points.map((p) => {
    at.set(...p).sub(centre);
    return [at.dot(right), at.dot(up), at.dot(back)];
  });
  const focal = h / 2 / Math.tan((camera.fov * Math.PI) / 360);
  const extent = (d) => {
    let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9];
    for (const [x, y, z] of local) {
      const k = focal / (d - z);
      x0 = Math.min(x0, x * k); x1 = Math.max(x1, x * k);
      y0 = Math.min(y0, y * k); y1 = Math.max(y1, y * k);
    }
    return [x0, x1, y0, y1];
  };
  let [lo, hi] = [Math.max(...local.map((p) => p[2])) + 0.5, 400];
  for (let i = 0; i < 24; i += 1) {
    const mid = (lo + hi) / 2;
    const [x0, x1, y0, y1] = extent(mid);
    if (x1 - x0 > rect.w || y1 - y0 > rect.h) lo = mid;
    else hi = mid;
  }
  const [x0, x1, y0, y1] = extent(hi);
  return {
    x: centre.x, y: centre.y, z: centre.z, d: hi, bx: back.x, by: back.y, bz: back.z,
    sx: ((rect.x + rect.w / 2 - (x0 + x1) / 2) / w) * 2 - 1,
    sy: 1 - ((rect.y + rect.h / 2 + (y0 + y1) / 2) / h) * 2,
  };
}

/** Ease the camera to a framing. `shake` nudges it, in world units. */
export function aim(camera, m, goal, rate, { dt, still, w, h }, shake = 0) {
  if (still || !m.shot || m.resized) m.shot = { ...goal };
  else for (const key in goal) m.shot[key] = approach(m.shot[key], goal[key], rate, dt);
  m.resized = false;
  const s = m.shot;
  camera.position.set(s.x + s.bx * s.d, s.y + s.by * s.d + shake, s.z + s.bz * s.d);
  camera.lookAt(s.x, s.y + shake, s.z);
  camera.aspect = w / h;
  camera.near = Math.max(0.1, s.d - 30);
  camera.far = s.d + 60;
  camera.updateProjectionMatrix();
  // slide the picture so the subject sits where the layout wants it
  camera.projectionMatrix.elements[8] -= s.sx;
  camera.projectionMatrix.elements[9] -= s.sy;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
}

/**
 * A full-bleed three.js canvas. `build(stage)` runs once and returns `frame(live, clock)`,
 * which runs every frame with whatever was last passed as `live`.
 */
export function useStage(build, live) {
  const canvasRef = useRef(null);
  const liveRef = useRef(live);
  const pokeRef = useRef(() => {});
  useEffect(() => {
    liveRef.current = live;
    pokeRef.current();
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    let renderer;
    try {
      renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      return undefined; // no WebGL: the words and the buttons still work
    }
    renderer.toneMapping = NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = VSMShadowMap;
    const scene = new Scene();
    const camera = new PerspectiveCamera(20, 1, 0.1, 200);
    const m = {};
    const extras = [];
    const stage = {
      renderer, scene, camera, m,
      studio: (options) => {
        const target = studio(renderer, options);
        extras.push(target);
        scene.environment = target.texture;
        scene.environmentIntensity = options.power ?? 1;
      },
      own: (thing) => { extras.push(thing); return thing; },
    };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = null;
    let [raf, last, w, h, gone] = [0, 0, 0, 0, false];
    let [dpr, slow] = [Math.min(2, window.devicePixelRatio || 1), 0];

    const tick = (now) => {
      raf = 0;
      if (!frame || !w || !h) return;
      const gap = last ? now - last : 16;
      last = now;
      // a machine that can't keep up gets fewer pixels, not fewer frames
      slow = gap > 24 && gap < 200 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 20 && dpr > 1) {
        dpr = Math.max(1, dpr - 0.5);
        slow = 0;
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        m.resized = true;
      }
      const busy = frame(liveRef.current, { w, h, now, t: still.matches ? 0 : now / 1000, dt: Math.min(0.05, gap / 1000), still: still.matches, dpr });
      canvas.dataset.ready = "";
      if (busy || !still.matches) raf = requestAnimationFrame(tick);
      else last = 0;
    };
    const poke = () => { if (!raf && !gone) raf = requestAnimationFrame(tick); };
    pokeRef.current = poke;
    const observer = new ResizeObserver(() => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      m.resized = true;
      poke();
    });
    // the letters are painted into textures, so the font has to be there first
    Promise.resolve(document.fonts?.load("800 40px 'Rubik Variable'")).catch(() => {}).then(() => {
      if (gone) return;
      frame = build(stage);
      observer.observe(canvas);
    });

    return () => {
      gone = true;
      observer.disconnect();
      cancelAnimationFrame(raf);
      pokeRef.current = () => {};
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const material of [o.material].flat().filter(Boolean)) {
          for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
          material.dispose();
        }
      });
      extras.forEach((thing) => thing.dispose());
      renderer.dispose();
    };
  }, [build]);
  return canvasRef;
}

/** Where the picture goes: the room the words leave on the landing, beside or above the form on auth. */
export function region(landing, w, h) {
  const narrow = w < 900;
  if (landing) return { narrow, x: 0, y: 0, w, h };
  return narrow ? { narrow, x: w * 0.1, y: 60, w: w * 0.8, h: h * 0.27 - 60 } : { narrow, x: w * 0.03, y: h * 0.12, w: w * 0.51, h: h * 0.78 };
}
