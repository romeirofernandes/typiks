import { m } from "framer-motion";
import { enterAt } from "@/lib/ease";
import { cn } from "@/lib/utils";

// One header for every app page: eyebrow, title, optional line of context,
// optional actions on the right. Same rhythm everywhere so pages read as one app.
export function PageHeader({ eyebrow, title, description, actions, className }) {
  return (
    <m.header
      {...enterAt(0)}
      className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-border/70 pb-4", className)}
    >
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">{eyebrow}</p>
        ) : null}
        <h1 className="mt-1.5 text-2xl font-semibold text-balance wrap-anywhere sm:text-3xl">{title}</h1>
        {description ? (
          <p className="mt-1.5 max-w-prose text-sm text-pretty text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </m.header>
  );
}
