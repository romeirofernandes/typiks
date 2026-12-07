export const RATING_TIERS = [
  {
    min: 1700,
    label: "Mythic",
    description: "Top 1% typing aura. Fast, precise, and absurdly consistent.",
    color: "bg-primary text-primary-foreground border-primary",
  },
  {
    min: 1500,
    label: "Knight",
    description: "Serious pace and clean control. You rarely fumble pressure rounds.",
    color: "bg-primary/45 text-foreground border-primary/60",
  },
  {
    min: 1300,
    label: "Vanguard",
    description: "Confident, reliable, and usually ahead of lobby tempo.",
    color: "bg-primary/25 text-foreground border-primary/45",
  },
  {
    min: 1100,
    label: "Contender",
    description: "Good fundamentals with enough speed to win close games.",
    color: "bg-primary/12 text-foreground border-primary/35",
  },
  {
    min: 900,
    label: "Cadet",
    description: "Progress phase. Building rhythm, control, and match confidence.",
    color: "bg-transparent text-foreground border-foreground/25",
  },
  {
    min: 0,
    label: "Rookie",
    description: "Starting rank. Lock in accuracy first, speed follows.",
    color: "bg-muted text-foreground border-border",
  },
];

export function getTierByRating(rating) {
  const safeRating = Number.isFinite(Number(rating)) ? Number(rating) : 0;
  return RATING_TIERS.find((tier) => safeRating >= tier.min) || RATING_TIERS.at(-1);
}

export function getTierProgress(rating) {
  const currentTier = getTierByRating(rating);
  const currentTierIndex = RATING_TIERS.findIndex((tier) => tier.label === currentTier.label);
  const nextTier = currentTierIndex > 0 ? RATING_TIERS[currentTierIndex - 1] : null;
  const tierProgressPercent = nextTier
    ? Math.max(
        0,
        Math.min(
          100,
          Math.round(
            ((Number(rating) - currentTier.min) /
              (nextTier.min - currentTier.min)) *
              100
          )
        )
      )
    : 100;

  return { currentTier, nextTier, tierProgressPercent };
}
