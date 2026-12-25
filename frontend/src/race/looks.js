/** How a race can look. Everyone starts on push; the others are in the profile. */
export const LOOKS = {
  push: { name: "Push", about: "Your light against theirs", sky: "push" },
  lanes: { name: "Lanes", about: "Your line above theirs", sky: "belt", lane: true },
  chase: { name: "Chase", about: "One line, with the gap between you filled in", sky: "belt", band: true },
};
export const DEFAULT_LOOK = "push";
export const isLook = (value) => Object.hasOwn(LOOKS, value);
