import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function formatBadgeCount(count) {
  return count > 99 ? "99+" : count;
}

// Hover label shown next to an icon-only (collapsed) sidebar item
export function SidebarHoverLabel({ expanded, label }) {
  if (expanded) {
    return null;
  }

  return (
    <span className="pointer-events-none invisible absolute left-full top-1/2 z-50 ml-2 -translate-y-1/2 whitespace-nowrap rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground opacity-0 shadow-sm transition-opacity duration-200 group-hover:visible group-hover:opacity-100">
      {label}
    </span>
  );
}

function ExpandedNavContent({ label, badgeCount }) {
  return (
    <>
      <span className="ml-3 truncate">{label}</span>
      {badgeCount > 0 ? (
        <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
          {formatBadgeCount(badgeCount)}
        </span>
      ) : null}
    </>
  );
}

function CollapsedNavBadge({ badgeCount }) {
  if (!(badgeCount > 0)) {
    return null;
  }

  return (
    <span className="absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
      {formatBadgeCount(badgeCount)}
    </span>
  );
}

function navButtonClassName({ expanded, active, muted, highlight }) {
  return cn(
    "h-11 border border-transparent transition-colors",
    expanded ? "w-full justify-start px-3" : "size-11 justify-center",
    // The shared pill behind the list is the hover/active state; the button's
    // own ghost hover would paint over it.
    "hover:bg-transparent dark:hover:bg-transparent hover:text-foreground",
    muted && "pointer-events-none opacity-55 saturate-0",
    highlight && !muted && "bg-primary/40 text-foreground hover:bg-primary/50 dark:bg-primary/30 dark:hover:bg-primary/40"
  );
}

export function SidebarNavButton({
  icon,
  label,
  active,
  expanded,
  onClick,
  badgeCount = 0,
  muted = false,
  highlight = false,
}) {
  const Icon = icon;

  return (
    <div className={cn("group relative flex", !expanded && "justify-center")}>
      <Button
        type="button"
        variant="ghost"
        onClick={onClick}
        aria-label={label}
        className={navButtonClassName({ expanded, active, muted, highlight })}
      >
        {<Icon size={18} className="shrink-0" />}
        {expanded ? (
          <ExpandedNavContent label={label} badgeCount={badgeCount} />
        ) : (
          <CollapsedNavBadge badgeCount={badgeCount} />
        )}
      </Button>

      <SidebarHoverLabel expanded={expanded} label={label} />
    </div>
  );
}
