import { usePageTitle } from "@/lib/hooks/use-page-title";
import { cn } from "@/lib/utils";

/** The frame of an ordinary page inside the shell: a title, something next to it, and the rest underneath. `name` is for the tab, when the title is more than text. */
export function Page({ title, name = title, side, className, children }) {
  usePageTitle(name);
  return (
    <div className={cn("mx-auto w-full max-w-3xl px-4 py-8 lg:px-10 lg:py-12", className)}>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 px-1">
        <h1 className="text-3xl font-medium tracking-tight">{title}</h1>
        {side}
      </header>
      {children}
    </div>
  );
}

/** One sentence where a list would be: nothing here yet, or it could not be loaded. */
export function PageNote({ children, action }) {
  return (
    <div className="grid justify-items-start gap-4 rounded-3xl bg-card/95 p-6">
      <p className="text-pretty text-foreground/80">{children}</p>
      {action}
    </div>
  );
}
