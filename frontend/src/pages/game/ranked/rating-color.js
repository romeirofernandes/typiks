export function getRatingColor(rating) {
  if (rating >= 1600) return "text-chart-5";
  if (rating >= 1400) return "text-chart-4";
  if (rating >= 1200) return "text-chart-3";
  if (rating >= 1000) return "text-chart-2";
  return "text-muted-foreground";
}
