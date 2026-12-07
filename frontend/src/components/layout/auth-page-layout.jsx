import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft01Icon } from "hugeicons-react";
import { Button } from "@/components/ui/button";
import { ThemeToggleButton } from "@/components/theme-toggle-button";
import { Logo } from "@/components/brand/logo";
import { ShaderBackground } from "@/components/backgrounds/shader-background";
import { asciiTextPiece } from "@/components/backgrounds/pieces";
import { useIsDark } from "@/hooks/useIsDark";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import BackgroundGrid from "@/components/landing/BackgroundGrid";

// Desktop: the wordmark as dithered ASCII on the left, the form on the right.
// Phones skip the canvas entirely and just get the form under the logo.
function AuthArt() {
  const isDark = useIsDark();
  const piece = useMemo(
    () => asciiTextPiece(isDark, { text: "typiks", cell: 7, fit: 0.82, align: "bottom", haze: 0.5 }),
    [isDark]
  );
  return (
    <div className="relative hidden min-h-svh overflow-hidden border-r border-border lg:block">
      <ShaderBackground piece={piece} speed={0.7} />
      <div className="relative flex h-full flex-col gap-10 p-10">
        <Link to="/" className="w-fit rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
          <Logo className="text-2xl font-sans" markClassName="size-6" />
        </Link>
        <div className="max-w-sm rounded-md border border-border bg-background/85 p-4 backdrop-blur-sm">
          <p className="font-sans text-xl font-semibold">Type fast. Win loud.</p>
          <p className="mt-1 text-sm text-muted-foreground">Ranked races, private rooms with friends, and a bot that never gets tired.</p>
        </div>
      </div>
    </div>
  );
}

/** Shared chrome for the sign-in / sign-up / forgot-password pages. */
export default function AuthPageLayout({ backTo = "/", children }) {
  const navigate = useNavigate();
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  return (
    <BackgroundGrid>
      <div className="relative grid min-h-svh text-foreground lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {isDesktop ? <AuthArt /> : null}

        <div className="relative flex min-h-svh flex-col">
          <div className="flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))] sm:p-6">
            <Button onClick={() => navigate(backTo)} variant="ghost" size="icon" aria-label="Go back">
              <ArrowLeft01Icon size={18} />
            </Button>
            <Link to="/" className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 lg:hidden">
              <Logo className="text-lg font-sans" markClassName="size-5" />
            </Link>
            <ThemeToggleButton variant="ghost" className="text-muted-foreground hover:text-foreground" />
          </div>
          <div className="flex flex-1 items-center justify-center px-4 pb-10 sm:px-6">
            <div className="w-full max-w-sm">{children}</div>
          </div>
        </div>
      </div>
    </BackgroundGrid>
  );
}
