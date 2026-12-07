import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Keyboard } from "@/components/ui/keyboard";
import { useAuth } from "@/hooks/useAuth";
import { usePlatformStats } from "@/hooks/useStats";
import CountUp from "@/components/CountUp";
import { FitToWidth } from "@/components/motion/fit-to-width";
import { ShaderBackground } from "@/components/backgrounds/shader-background";
import { useIsDark } from "@/hooks/useIsDark";
import { terracesPiece } from "@/components/backgrounds/pieces";

export default function HeroSection() {
  const { state: { currentUser } } = useAuth();
  const { data: platformStats } = usePlatformStats();
  const isDark = useIsDark();
  const piece = useMemo(() => terracesPiece(isDark), [isDark]);

  return (
    <section className="relative isolate flex min-h-svh items-center justify-center overflow-hidden px-4 pb-10 pt-28 [font-family:var(--font-sans)] normal-case sm:pt-32">
      <ShaderBackground piece={piece} className="-z-10" />

      <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-8 text-center">
        <div className="space-y-4">
          <h1 className="text-balance text-5xl font-bold leading-[1.02] tracking-tighter text-foreground sm:text-6xl md:text-7xl">
            Type Fast. Win Loud.
          </h1>
          <p className="mx-auto max-w-md text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
            Join a room, race the clock, and climb the leaderboard.
          </p>
        </div>

        <div className="flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link to={currentUser ? "/dashboard" : "/signup"}>Play Now</Link>
          </Button>
          {currentUser ? null : (
            <Button asChild variant="secondary" size="lg" className="w-full sm:w-auto">
              <Link to="/signin">Try as guest</Link>
            </Button>
          )}
        </div>

        {/* Reserve the line so the keyboard doesn't jump when stats land */}
        <p className="h-5 font-mono text-xs tabular-nums text-muted-foreground sm:text-sm">
          {platformStats?.totalGames > 0 ? (
            <>
              <CountUp to={platformStats.totalGames} separator="," className="font-semibold text-foreground" />{" "}
              races played by{" "}
              <CountUp to={platformStats.totalUsers} separator="," className="font-semibold text-foreground" />{" "}
              typists
            </>
          ) : null}
        </p>

        <FitToWidth className="w-full">
          <Keyboard size="lg" theme="typiks" options={{ sound: true, haptics: true, nativeBehavior: true }} />
        </FitToWidth>
      </div>
    </section>
  );
}
