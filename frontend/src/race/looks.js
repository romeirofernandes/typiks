/** How a race can look. Everyone starts on push; the others are in the profile. */
export const LOOKS = {
  push: { name: "Push", sky: "push" },
  lanes: { name: "Lanes", sky: "belt", lane: true },
  page: { name: "Page", sky: "belt", page: true },
};
export const DEFAULT_LOOK = "push";
export const isLook = (value) => Object.hasOwn(LOOKS, value);

/** How much you see of the other one in the text: their cursor and the face on it. */
export const RIVAL_CURSORS = { normal: "Normal", faint: "Faint", hidden: "Hidden" };
export const DEFAULT_RIVAL_CURSOR = "normal";
export const isRivalCursor = (value) => Object.hasOwn(RIVAL_CURSORS, value);
