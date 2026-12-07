import { clsx } from "clsx";
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function randomRange(min, max) {
  return Math.random() * (max - min) + min;
}

const numberFormat = new Intl.NumberFormat();

// Locale-aware count with separators ("12,840"); non-numbers render as 0
export function formatCount(value) {
  const n = Number(value);
  return numberFormat.format(Number.isFinite(n) ? n : 0);
}

// "1 game" / "12,840 games"
export function formatCountWithNoun(value, singular, plural = `${singular}s`) {
  const n = Number(value);
  return `${formatCount(n)} ${n === 1 ? singular : plural}`;
}

// Percentages arrive as 0, "66.7" or 66.7; always show one decimal
export function formatPercent(value) {
  const n = Number(value);
  return `${(Number.isFinite(n) ? n : 0).toFixed(1)}%`;
}
