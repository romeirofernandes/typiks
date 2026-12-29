export const SPRING_LAYOUT = {
  type: "spring",
  stiffness: 380,
  damping: 32,
};
// Strong ease-out for UI entering or responding (Emil's curve)
export const EASE_OUT = [0.23, 1, 0.32, 1];

// Default for every m.* without its own transition (set on MotionConfig in main.jsx)
export const UI_TRANSITION = { duration: 0.2, ease: EASE_OUT };

// Hover-driven fades (chart dimming, axis labels): plain ease, quick, since they
// fire every time the pointer crosses a chart
export const HOVER_FADE = { duration: 0.15, ease: [0.25, 0.1, 0.25, 1] };

/** Dragged handles and fills (sliders) - critically damped `useSpring` config,
 * so the value follows the pointer butterily and never rebounds off an end. */
export const SPRING_GLIDE = {
  stiffness: 700,
  damping: 50,
  mass: 0.5
};
