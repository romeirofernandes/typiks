import { clsx } from "clsx";
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const numberFormat = new Intl.NumberFormat();

// Locale-aware count with separators ("12,840"); non-numbers render as 0
export function formatCount(value) {
  const n = Number(value);
  return numberFormat.format(Number.isFinite(n) ? n : 0);
}
