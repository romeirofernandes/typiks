import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-muted", className)}
      {...props}
    />
  );
}

// Inline bar that sits inside a line of text, so the line keeps its real
// line-height while loading and nothing moves when the value lands.
function TextSkeleton({ className, ...props }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block h-[0.8em] animate-pulse rounded-sm bg-muted align-middle", className)}
      {...props}
    />
  );
}

export { Skeleton, TextSkeleton };
