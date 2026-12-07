// Adapted from beui.dev/components/motion/shared-layout-bg: the pill is a
// shared `layoutId` element that framer-motion glides between items, instead
// of measuring DOM rects by hand. Added `activeKey` so the pill rests on the
// current route and only follows the pointer while hovering.
import { m, useReducedMotion } from "framer-motion";
import { Children, isValidElement, useId, useRef, useState } from "react";
import { SPRING_LAYOUT } from "@/lib/ease";
import { cn } from "@/lib/utils";

export function SharedLayoutBg({
  children,
  className,
  onMouseLeave,
  onBlur,
  pillClassName,
  pillContainerClassName,
  inset = 20,
  activeKey = null,
  ...props
}) {
  const [hoverKey, setHoverKey] = useState(null);
  const uid = useId();
  const reduce = useReducedMotion();
  // Focus leaving the list only clears the hover pill when the pointer isn't
  // still resting on an item.
  const hovering = useRef(false);

  const shownKey = hoverKey ?? activeKey;

  const handleMouseLeave = (event) => {
    hovering.current = false;
    if (!event.currentTarget.contains(document.activeElement)) setHoverKey(null);
    onMouseLeave?.(event);
  };

  const handleBlur = (event) => {
    const next = event.relatedTarget;
    if (!hovering.current && !(next instanceof Node && event.currentTarget.contains(next))) {
      setHoverKey(null);
    }
    onBlur?.(event);
  };

  return (
    // layoutRoot scopes the pill's layout projection to this list, so the
    // sidebar's width transition and scrolling can't smear into its movement.
    <m.div
      {...props}
      layoutRoot
      onMouseLeave={handleMouseLeave}
      onBlur={handleBlur}
      className={cn("relative flex w-full flex-col", className)}
    >
      {Children.map(children, (child) => {
        if (!isValidElement(child)) return child;
        const key = child.key;
        const isShown = key != null && key === shownKey;
        return (
          <div
            key={key}
            className="relative"
            onPointerEnter={(event) => {
              // a tap fires enter but never leave, which would park the
              // pill on whatever got touched; only a real mouse follows
              if (event.pointerType !== "mouse") return;
              hovering.current = true;
              setHoverKey(key);
            }}
            onFocus={() => setHoverKey(key)}
          >
            {isShown ? (
                <m.div
                  layoutId={`shared-bg-${uid}`}
                  transition={reduce ? { duration: 0 } : SPRING_LAYOUT}
                  className={cn(
                    "pointer-events-none absolute inset-y-0 rounded-2xl bg-muted/80",
                    pillContainerClassName,
                    pillClassName
                  )}
                  style={{ left: -inset, right: -inset }}
                />
              ) : null}
            <div className="relative z-10">{child}</div>
          </div>
        );
      })}
    </m.div>
  );
}
