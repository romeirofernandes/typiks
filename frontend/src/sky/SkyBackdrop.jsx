import { useEffect, useRef } from "react";
import { Sky } from "./sky";

const FRAME_MS = 1000 / 24; // it drifts; nobody can tell this from 60, but a battery can
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

/** The landing's light, low behind the pages you get after signing in. */
export function SkyBackdrop() {
  const host = useRef(null);

  useEffect(() => {
    // a fresh canvas every time: one that has lost its context can never be drawn on again
    const canvas = host.current.appendChild(document.createElement("canvas"));
    canvas.className = "absolute inset-0 size-full";
    const sky = Sky.on(canvas);
    if (!sky) return () => canvas.remove();
    const resize = () => {
      const { innerWidth: width, innerHeight: height } = window;
      sky.resize(width, height, { x: width * 0.5, y: height * 1.12, s: 1 });
    };
    resize();
    window.addEventListener("resize", resize);
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      frame = requestAnimationFrame(tick);
      if (now - last < FRAME_MS || document.querySelector(".race")) return; // a race draws its own, right on top of this
      sky.draw(Math.min(0.1, (now - last) / 1000), 0, calm.matches);
      last = now;
    });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      sky.destroy();
      canvas.remove();
    };
  }, []);

  return <div ref={host} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-background" />;
}
