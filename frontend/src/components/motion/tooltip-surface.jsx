"use client";;
import { motion, useReducedMotion } from "motion/react";
import { EASE_OUT } from "@/lib/ease";
import { cn } from "@/lib/utils";

const ENTER = { duration: 0.18, ease: EASE_OUT };
const EXIT = { duration: 0.12, ease: EASE_OUT };
const INSTANT = { duration: 0 };

/**
 * `custom` is the `instant` flag. An exiting surface reads it from its
 * `AnimatePresence`, so a tooltip replaced by a neighbour vanishes at once
 * even though it has already left the React tree.
 */
const variants = reduce => ({
  closed: (instant = false) => ({
    opacity: 0,
    scale: reduce ? 1 : 0.97,
    transition: instant ? INSTANT : EXIT,
  }),

  open: (instant = false) => ({
    opacity: 1,
    scale: 1,
    transition: instant ? INSTANT : ENTER,
  })
});

/** Presentation only: the unanimated parent owns measurement and positioning. */
export function TooltipSurface({
  children,
  className,
  ref,
  ready = true,
  instant = false,
  style,
  ...props
}) {
  const reduce = useReducedMotion() ?? false;
  return (
    <motion.span
      ref={ref}
      role="tooltip"
      custom={instant}
      variants={variants(reduce)}
      initial="closed"
      animate={ready ? "open" : "closed"}
      exit="closed"
      style={{ transformOrigin: "var(--tooltip-origin, center)", ...style }}
      className={cn(
        // 13px is half a one-line tooltip's height (16px line, 8px padding,
        // 2px border): one line reads as a pill, and taller content such as a
        // chart readout gets rounded corners instead of round ends.
        "block whitespace-nowrap rounded-[13px] border border-border bg-background px-3 py-1 text-xs font-medium text-foreground shadow-[0_8px_24px_-8px_rgb(0_0_0/0.16)]",
        className,
      )}
      {...props}
    >
      {children}
    </motion.span>
  );
}
