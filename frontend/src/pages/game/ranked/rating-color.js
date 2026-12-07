// Rating emphasis, readable on both themes: higher ratings get louder (ink, then
// brand) instead of walking a hue ramp that fades into the page in one theme.
export function getRatingColor(rating) {
  if (rating >= 1400) return "text-brand";
  if (rating >= 1200) return "text-foreground";
  if (rating >= 1000) return "text-foreground/80";
  return "text-muted-foreground";
}
