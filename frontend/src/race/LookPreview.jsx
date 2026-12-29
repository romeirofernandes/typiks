import { useEffect, useRef } from "react";
import { UserAvatar } from "@/components/ui/user-avatar";
import { usePreferences } from "@/hooks/usePreferences";
import { Sky } from "@/sky/sky";
import { cn } from "@/lib/utils";
import { textFor } from "@shared/race.js";
import { LOOKS } from "./looks";
import { isCalm } from "./motion";
import { stageFor } from "./stage";
import { Replay, pacerKeys } from "./typist";
import "./tape.css";

const LOOP_MS = 9000;
const FRAME_MS = 1000 / 30;
const STILL_AT = 5200;
const SEED = 7;
const text = textFor(SEED, 15);

/** A steady run of random numbers, so all the previews show the same race. */
const steady = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const MINE = pacerKeys(text, 96, LOOP_MS, steady(11));
const THEIRS = pacerKeys(text, 88, LOOP_MS, steady(29));

/** A race in one of the looks, in a small box. A picture until `playing`. It is the real drawing, so it is always up to date. */
export function LookPreview({ look, rival, playing, className }) {
  const { accent, rivalCursor } = usePreferences();
  const hidden = rivalCursor === "hidden";
  const lights = useRef(null);
  const stage = useRef(null);
  const flag = useRef(null);
  const run = useRef(null); // turns it on and off without drawing everything again
  const wanted = useRef(playing);

  useEffect(() => {
    const kind = LOOKS[look];
    const host = stage.current;
    const pushing = kind.sky === "push";
    const canvas = lights.current.appendChild(document.createElement("canvas"));
    canvas.className = "absolute inset-0 size-full";
    const sky = Sky.on(canvas, kind.sky);
    const words = stageFor(look, host, text, flag.current);
    let me = new Replay(MINE);
    let them = new Replay(THEIRS);
    let frame = 0;
    let last = 0;
    let clock = 0;
    let split = 0.5;
    let sized = false;

    const show = (at, dt) => {
      me.goTo(at);
      them.goTo(at);
      words.setMine(me.count);
      words.setTheirs(them.count);
      words.frame(dt);
      if (pushing) {
        const to = 0.5 + 0.44 * Math.tanh((me.count - them.count) / 8);
        split += (to - split) * (dt >= 1 ? 1 : 1 - Math.exp(-4 * dt));
        sky?.setSplit(split);
      }
      if (sky) sky.stale ||= isCalm();
      sky?.draw(dt, 0.3, isCalm());
    };
    const restart = (at) => {
      clock = at;
      me = new Replay(MINE);
      them = new Replay(THEIRS);
    };
    const still = () => {
      restart(STILL_AT);
      show(STILL_AT, 1);
    };
    const resize = () => {
      const { width, height } = host.getBoundingClientRect();
      if (!width) return;
      words.resize(width, height, { size: Math.max(14, Math.min(width * 0.075, height * 0.17)) });
      sky?.resize(width, height, pushing ? { x: 0, y: height / 2, s: height * 2 } : { x: width * 0.5, y: height * 1.12, s: 1 }, 1.5);
      sized = true;
      if (!frame) still();
    };
    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      if (now - last < FRAME_MS - 2 || !sized) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      clock += dt * 1000;
      if (clock > LOOP_MS) restart(0);
      show(clock, dt);
    };
    const observer = new ResizeObserver(resize);
    run.current = (on) => {
      cancelAnimationFrame(frame);
      frame = 0;
      if (!sized) return;
      if (!on || isCalm()) return still();
      restart(0);
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    let gone = false;
    document.fonts.load('450 32px "Rubik Variable"').catch(() => {}).then(() => {
      if (gone) return;
      resize();
      observer.observe(host);
      run.current(wanted.current);
    });
    return () => {
      gone = true;
      run.current = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      words.destroy();
      sky?.destroy();
      canvas.remove();
    };
    // a still one has to be drawn again in the new colour
  }, [look, accent, hidden]);

  useEffect(() => {
    wanted.current = playing;
    run.current?.(playing);
  }, [playing]);

  return (
    <div data-look={look} data-rival-cursor={rivalCursor} aria-hidden="true" className={cn("relative isolate aspect-[16/9] w-full overflow-hidden rounded-sm bg-background text-foreground [--mine:var(--primary)] [--theirs:#ffab5e]", className)}>
      <div ref={lights} className="absolute inset-0 -z-10" />
      <div ref={stage} className="absolute inset-0">
        {hidden ? null : <div ref={flag} className="race-flag"><UserAvatar username={rival} size="sm" /></div>}
      </div>
    </div>
  );
}
