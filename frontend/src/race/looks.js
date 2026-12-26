/** How a race can look. Everyone starts on push; the others are in the profile. */
export const LOOKS = {
  push: { name: "Push", sky: "push" },
  lanes: { name: "Lanes", sky: "belt", lane: true },
  chase: { name: "Chase", sky: "belt", band: true },
  page: { name: "Page", sky: "belt", page: true },
};
export const DEFAULT_LOOK = "push";
export const isLook = (value) => Object.hasOwn(LOOKS, value);
