/** Names for how good a rating is, best first. */
const TIERS = [
  { min: 1700, name: "Mythic" },
  { min: 1500, name: "Knight" },
  { min: 1300, name: "Vanguard" },
  { min: 1100, name: "Contender" },
  { min: 900, name: "Cadet" },
  { min: 0, name: "Rookie" },
];

/** { name, next, progress }: `next` is the tier above or undefined, `progress` how far you are towards it, 0 to 1. */
export function tierOf(rating) {
  const at = TIERS.findIndex(({ min }) => rating >= min);
  const { min, name } = TIERS[at];
  const next = TIERS[at - 1];
  return { name, next, progress: next ? (rating - min) / (next.min - min) : 1 };
}
