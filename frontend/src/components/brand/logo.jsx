import { cn } from "@/lib/utils";

// typiks keycap mark (docs/brand, direction "Keycap"). Uses currentColor so it
// follows the surrounding text colour in both themes.
export function LogoMark({ className, title }) {
  return (
    <svg
      viewBox="3 3 42 42"
      className={cn("size-6 shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path fill="currentColor" fillRule="evenodd" d="M12 3H36C40.97 3 45 7.03 45 12V36C45 40.97 40.97 45 36 45H12C7.03 45 3 40.97 3 36V12C3 7.03 7.03 3 12 3ZM15 8C12.24 8 10 10.24 10 13V28C10 30.76 12.24 33 15 33H33C35.76 33 38 30.76 38 28V13C38 10.24 35.76 8 33 8Z" />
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
