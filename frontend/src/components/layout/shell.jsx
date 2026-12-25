import { createElement } from "react";
import { Calendar03Icon, PlayIcon, RankingIcon, UserMultipleIcon } from "hugeicons-react";
import { Link, useLocation } from "react-router-dom";
import { Logo } from "@/components/brand/logo";
import { SharedLayoutBg } from "@/components/motion/shared-layout-bg";
import { Key } from "@/components/ui/key";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";
import { SkyBackdrop } from "@/sky/SkyBackdrop";

const PAGES = [
  { to: "/play", label: "Play", icon: PlayIcon },
  { to: "/daily", label: "Daily", icon: Calendar03Icon },
  { to: "/friends", label: "Friends", icon: UserMultipleIcon },
  { to: "/leaderboard", label: "Leaderboard", icon: RankingIcon },
];
const RING = "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function Badge({ count, className }) {
  if (!count) return null;
  return (
    <span className={cn("grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs font-semibold tabular-nums text-primary-foreground", className)}>
      {count > 99 ? "99+" : count}
      <span className="sr-only"> waiting</span>
    </span>
  );
}

/** Everything around a page: the sky, the sidebar on a desktop, tabs at the bottom on a phone. */
export function Shell({ username, waiting = 0, here, children }) {
  const { pathname } = useLocation();
  const current = here ?? pathname;

  return (
    <div className="isolate flex min-h-svh text-foreground antialiased">
      <a href="#main" className={cn("sr-only z-50 rounded-xl bg-background font-medium focus:not-sr-only focus:fixed focus:px-4 focus:py-3 focus:left-4 focus:top-4", RING)}>Skip to the page</a>
      <SkyBackdrop />

      <aside className="sticky top-0 hidden h-svh w-56 shrink-0 flex-col p-4 lg:flex">
        <Link to="/play" className={cn("mb-6 flex h-11 w-fit items-center rounded-md px-3", RING)}>
          <Logo className="text-xl font-medium" markClassName="size-6" />
        </Link>
        <nav aria-label="Main">
          <SharedLayoutBg activeKey={current} inset={0} className="gap-1" pillClassName="rounded-xl" pillContainerClassName="bg-foreground/10">
            {PAGES.map(({ to, label, icon }, i) => (
              <Link
                key={to}
                to={to}
                aria-current={current === to ? "page" : undefined}
                className={cn("flex h-12 items-center gap-3 rounded-xl px-3 font-medium", RING, current === to ? "text-foreground" : "text-foreground/75")}
              >
                {createElement(icon, { size: 20 })}
                {label}
                {label === "Friends" ? <Badge count={waiting} /> : null}
                <span className="ml-auto opacity-60"><Key k={String(i + 1)} /></span>
              </Link>
            ))}
          </SharedLayoutBg>
        </nav>
        <Link to="/profile" aria-current={current === "/profile" ? "page" : undefined} className={cn("mt-auto flex h-13 items-center gap-3 rounded-xl px-2.5 font-medium transition-colors duration-150 hover:bg-foreground/10 aria-[current]:bg-foreground/10", RING)}>
          <UserAvatar username={username} />
          <span className="min-w-0 flex-1 truncate">{username}</span>
          <span className="opacity-60"><Key k="5" /></span>
        </Link>
      </aside>

      <main id="main" tabIndex={-1} className="min-w-0 outline-none flex-1 pb-[calc(4.5rem+env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)] lg:pb-0">{children}</main>

      <nav aria-label="Main" data-tabs className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] lg:hidden">
        {[...PAGES, { to: "/profile", label: "You" }].map(({ to, label, icon }, i) => (
          <Link
            key={to}
            to={to}
            aria-current={current === to ? "page" : undefined}
            className={cn("relative flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium transition-[color,scale] duration-150 ease-out active:scale-95", RING, current === to ? "text-primary" : "text-muted-foreground")}
          >
            {icon ? createElement(icon, { size: 22 }) : <UserAvatar username={username} className="size-[22px]" />}
            <span className="truncate">{label === "Leaderboard" ? "Ranks" : label}</span>
            <Key k={String(i + 1)} hidden />
            {label === "Friends" ? <Badge count={waiting} className="absolute left-1/2 top-1 ml-1.5 h-4 min-w-4 text-[10px]" /> : null}
          </Link>
        ))}
      </nav>
    </div>
  );
}
