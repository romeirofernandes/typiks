import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowRight01Icon } from "hugeicons-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { usePlatformStats } from "@/hooks/useStats";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { ShaderBackground } from "@/components/backgrounds/shader-background";
import { useIsDark } from "@/hooks/useIsDark";
import { asciiTextPiece } from "@/components/backgrounds/pieces";

const LINK_GROUPS = [
  {
    title: "Play",
    links: [
      { label: "Ranked", to: "/start-game" },
      { label: "Rooms", to: "/create-room" },
      { label: "Bot mode", to: "/bot-mode" },
      { label: "Free play", to: "/freeplay" },
    ],
  },
  {
    title: "Community",
    links: [
      { label: "Leaderboard", to: "/leaderboard" },
      { label: "The Globe", to: "/the-globe" },
      { label: "Friends", to: "/friends" },
    ],
  },
];

const numberFormat = new Intl.NumberFormat("en");

export default function Footer() {
  const { state: { currentUser } } = useAuth();
  const { data: platformStats } = usePlatformStats();
  const isDark = useIsDark();
  const wide = useMediaQuery("(min-width: 640px)");
  // Smaller cells on phones so the wordmark keeps enough glyphs to read
  const piece = useMemo(
    () => asciiTextPiece(isDark, { text: "typiks", align: "bottom", fit: 0.94, cell: wide ? 9 : 5 }),
    [isDark, wide]
  );

  const accountLinks = currentUser
    ? [{ label: "Dashboard", to: "/dashboard" }, { label: "Profile", to: "/profile" }]
    : [{ label: "Sign up", to: "/signup" }, { label: "Sign in", to: "/signin" }];

  return (
    <footer className="relative z-10 mt-16 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] [font-family:var(--font-sans)] normal-case">
      <div className="mx-auto grid w-full max-w-5xl gap-12 px-4 pb-10 pt-16 sm:px-6 md:grid-cols-[minmax(0,1fr)_auto] md:gap-16">
        <div className="max-w-sm">
          <h2 className="text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Ready for your next race?
          </h2>
          <p className="mt-3 text-pretty text-sm text-muted-foreground sm:text-base">
            Make an account, start a room, and run a fast match with friends.
          </p>
          <Button asChild size="lg" className="group mt-6">
            <Link to={currentUser ? "/dashboard" : "/signup"}>
              {currentUser ? "Back to the game" : "Create my account"}
              <ArrowRight01Icon size={18} className="transition-transform duration-200 ease-out group-hover:translate-x-0.5" />
            </Link>
          </Button>
          <p className="mt-6 h-4 font-mono text-xs tabular-nums text-muted-foreground">
            {platformStats?.totalGames > 0
              ? `${numberFormat.format(platformStats.totalGames)} races · ${numberFormat.format(platformStats.totalUsers)} typists`
              : null}
          </p>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-8 sm:grid-cols-3">
          {[...LINK_GROUPS, { title: "Account", links: accountLinks }].map((group) => (
            <div key={group.title} className="min-w-0">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{group.title}</p>
              <ul className="mt-4 space-y-2.5">
                {group.links.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="text-sm text-foreground/80 transition-colors duration-150 hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      {/* The wordmark, redrawn as dithered ASCII */}
      <div className="relative h-36 overflow-hidden sm:h-56 lg:h-72">
        <ShaderBackground piece={piece} />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-background to-transparent" />
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-4 py-5 font-mono text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© 2026 typiks</p>
          <p>
            crafted by <span className="text-foreground">romeiro</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
