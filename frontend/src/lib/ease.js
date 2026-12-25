export const SPRING_LAYOUT = {
  type: "spring",
  stiffness: 380,
  damping: 32,
};
// Strong ease-out for UI entering or responding (Emil's curve); in-out for on-screen movement
export const EASE_OUT = [0.23, 1, 0.32, 1];
export const EASE_IN_OUT = [0.77, 0, 0.175, 1];

// Default for every m.* without its own transition (set on MotionConfig in main.jsx)
export const UI_TRANSITION = { duration: 0.2, ease: EASE_OUT };

// Typing hot path: these fire per word / per wrapped line while someone is mid-race,
// so they settle fast and never trail the typist
export const PROGRESS = { duration: 0.15, ease: EASE_OUT };
export const LINE_SCROLL = { duration: 0.15, ease: EASE_OUT };


// Page entrances: sections fade + rise 8px in 200ms, 40ms apart, so a page is
// settled in ~350ms. Under reduced motion MotionConfig drops the rise, keeps the fade.
export function enterAt(step = 0) {
  return {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { ...UI_TRANSITION, delay: step * 0.04 },
  };
}

// Hover-driven fades (chart dimming, axis labels): plain ease, quick, since they
// fire every time the pointer crosses a chart
export const HOVER_FADE = { duration: 0.15, ease: [0.25, 0.1, 0.25, 1] };

// Springs used by the components in components/motion
/** Accelerating curve for things that fall (a dropped ball, a toppled block). Not for UI entrances. */
export const EASE_IN = [0.55, 0, 1, 0.45];
export const EASE_DRAWER = [0.32, 0.72, 0, 1];

/** CSS string form of EASE_OUT for inline style transitions. */
export const EASE_OUT_CSS = "cubic-bezier(0.23, 1, 0.32, 1)";

/** Press feedback on buttons and other tappable surfaces. */
export const SPRING_PRESS = {
  type: "spring",
  stiffness: 500,
  damping: 30,
  mass: 0.6
};

/** Playful pops - badges, checkmarks and counts that land with a small overshoot. */
export const SPRING_BOUNCE = {
  type: "spring",
  stiffness: 480,
  damping: 24,
  mass: 0.7
};

/** Content swaps - label/icon slots trading places inside a control. */
export const SPRING_SWAP = {
  type: "spring",
  stiffness: 460,
  damping: 30,
  mass: 0.55
};

/** Overlay panel entrances - modals and sheets summoned by pointer. */
export const SPRING_PANEL = {
  type: "spring",
  stiffness: 420,
  damping: 40,
  mass: 0.5
};


/** Cursor-follow physics for decorative mouse tracking (magnetic, tilt, dock). */
export const SPRING_MOUSE = {
  stiffness: 200,
  damping: 15,
  mass: 0.3
};

/** Dragged handles and fills (sliders) - critically damped `useSpring` config,
 * so the value follows the pointer butterily and never rebounds off an end. */
export const SPRING_GLIDE = {
  stiffness: 700,
  damping: 50,
  mass: 0.5
};

/** Shared-surface morphs: a trigger growing into its panel and back on one
 * weighted spring, so opening and closing travel the same path. */
export const SPRING_MORPH = {
  type: "spring",
  duration: 0.5,
  bounce: 0.22
};
