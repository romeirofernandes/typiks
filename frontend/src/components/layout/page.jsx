import { cn } from "@/lib/utils";

/**
 * The frame of a page inside the shell, as wide as there is room. On a desktop it is exactly one screen: what is long
 * scrolls in its own <Scroll>, never the page.
 */
export function Page({ title, side, children }) {
  return (
    <div className="flex w-full max-w-[100rem] flex-col px-(--gutter) py-8 lg:h-svh lg:min-h-[38rem] lg:py-10">
      <header className="mb-6 flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-4 lg:mb-8">
        <h1 className="min-w-0 text-3xl font-medium tracking-tight lg:text-4xl">{title}</h1>
        {side}
      </header>
      {children}
    </div>
  );
}

/** Two columns on a desktop, the wide one first; one under the other on anything smaller. */
export const Columns = ({ className, children }) => (
  <div className={cn("grid grid-cols-1 gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,23rem)] lg:grid-rows-[minmax(0,1fr)]", className)}>{children}</div>
);
export const Column = ({ className, children }) => <div className={cn("flex min-h-0 min-w-0 flex-col gap-4", className)}>{children}</div>;

/** One thing on a page. `list` is for rows of people, which bring their own padding. `hot` when there is a <Key> in the title. */
export function Panel({ title, about, side, list, hot, className, children }) {
  return (
    <section data-hot={hot || undefined} className={cn("min-w-0 rounded-3xl bg-card/95", list ? "p-2" : "p-5 lg:p-6", className)}>
      {title ? (
        <header className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-3", list ? "min-h-12 px-3" : "mb-5")}>
          <div className="min-w-0">
            <h2 className="text-lg font-medium">{title}</h2>
            {about ? <p className="text-pretty text-foreground/75 tabular-nums">{about}</p> : null}
          </div>
          {side}
        </header>
      ) : null}
      {children}
    </section>
  );
}

/** One sentence where a list would be: nothing here yet, or it could not be loaded. */
export function PageNote({ children, action }) {
  return (
    <Panel className="grid justify-items-start gap-4">
      <p className="text-pretty text-foreground/80">{children}</p>
      {action}
    </Panel>
  );
}
