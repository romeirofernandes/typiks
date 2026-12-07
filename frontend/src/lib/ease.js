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
