import { Blobatar } from "blobatar/react";
import "blobatar/motion.css";
import { cn } from "@/lib/utils";

const SIZES = { sm: "size-7", md: "size-8", lg: "size-14" };

/** The face that goes with a username. Always next to the name itself, so it says nothing to a screen reader. */
export function UserAvatar({ username = "Player", size = "md", className }) {
  return (
    <span aria-hidden="true" className={cn("inline-flex shrink-0 overflow-hidden rounded-full", SIZES[size], className)}>
      <Blobatar name={username} size={48} animate="hover" title="" className="size-full" />
    </span>
  );
}
