import { Children } from "react";
import { cn } from "@/lib/utils";

/**
 * Every label a button can show, stacked in one grid cell. The inactive ones
 * stay invisible but still size the cell, so the button is always as wide as
 * its longest label and doesn't resize (or push its neighbours) when the label
 * changes: Create Room -> Creating..., Copy -> Copied!, Invite -> Invited.
 */
export function StableLabel({ labels, active = 0, className }) {
  return (
    <span className={cn("inline-grid", className)}>
      {/* Labels are positional (active is an index), so Children.map's position keys are the right identity */}
      {Children.map(labels, (label, index) => (
        <span
          aria-hidden={index === active ? undefined : true}
          className={cn(
            "col-start-1 row-start-1 inline-flex items-center justify-center gap-2",
            index !== active && "invisible"
          )}
        >
          {label}
        </span>
      ))}
    </span>
  );
}
