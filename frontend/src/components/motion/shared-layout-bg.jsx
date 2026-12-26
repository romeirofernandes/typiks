// Adapted from beui.dev/components/motion/shared-layout-bg. Here the pill does not follow the pointer: it is on the
// page that is open, and glides only when another one opens. Pointing at a row just shades it.
import { m, useReducedMotion } from "motion/react";
import { Children, useId } from "react";
import { SPRING_LAYOUT } from "@/lib/ease";
import { cn } from "@/lib/utils";

/** A column of links. The pill is behind the one whose `key` is `activeKey`. */
export function SharedLayoutBg({ activeKey, className, children }) {
  const uid = useId();
  const reduce = useReducedMotion();
  return (
    // layoutRoot keeps the page's own movement and scrolling out of the pill's
    <m.div layoutRoot className={cn("relative flex w-full flex-col", className)}>
      {Children.map(children, (child) => {
        const active = child.key === activeKey;
        return (
          <div className={cn("relative rounded-xl", !active && "transition-colors duration-150 hover:bg-foreground/5")}>
            {active ? <m.div layoutId={`shared-bg-${uid}`} transition={reduce ? { duration: 0 } : SPRING_LAYOUT} className="pointer-events-none absolute inset-0 rounded-xl bg-foreground/10" /> : null}
            <div className="relative z-10">{child}</div>
          </div>
        );
      })}
    </m.div>
  );
}
