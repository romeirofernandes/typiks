import { cn } from "@/lib/utils";

// The lit key off the landing's belt, seen from above: a dark side all the way round, the bright face on top,
// sitting a little high because you look at it from the front.
export function LogoMark({ className, title }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("size-6 shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <rect x="1" y="1" width="22" height="22" rx="5.5" fill="color-mix(in oklab, var(--primary) 58%, black)" />
      <rect x="4.25" y="2.75" width="15.5" height="14.5" rx="3.75" fill="color-mix(in oklab, var(--primary) 88%, white)" />
    </svg>
  );
}

export function Logo({ className, markClassName }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <LogoMark className={markClassName} />
      typiks
    </span>
  );
}
