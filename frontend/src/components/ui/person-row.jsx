import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";

/** One person in a list, with what you can do about them on the right. */
export function PersonRow({ name, avatar = name, note, online, faded, children }) {
  return (
    <li data-row tabIndex={-1} className={cn("flex min-h-16 items-center gap-3 rounded-xl px-3 py-2 outline-none focus:bg-foreground/8", faded && "opacity-60")}>
      <span className="relative">
        <UserAvatar username={avatar} />
        {online ? <span aria-hidden="true" className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-success ring-2 ring-card" /> : null}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate font-medium">{name}</span>
        {note ? <span className="block truncate text-sm text-muted-foreground">{note}</span> : null}
      </span>
      {children}
    </li>
  );
}
