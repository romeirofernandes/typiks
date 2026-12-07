import { useMemo } from "react";
import { m } from "framer-motion";
import { ShaderBackground } from "@/components/backgrounds/shader-background";
import { asciiTextPiece } from "@/components/backgrounds/pieces";
import { useIsDark } from "@/hooks/useIsDark";
import { enterAt } from "@/lib/ease";

// Pre-game setup shared by Bot Mode and Free Play: settings on one side, an
// ASCII panel that spells out the current choice on the other (same art
// language as the ranked mode picker). Phones get the art as a short banner.
export function SetupLayout({ artText, artSpeed = 1, caption, children, footer }) {
  const isDark = useIsDark();
  const piece = useMemo(
    () => asciiTextPiece(isDark, { text: artText, cell: 7, fit: 0.72, haze: 0.5 }),
    [isDark, artText]
  );

  return (
    <m.div
      {...enterAt(1)}
      className="grid min-h-0 flex-1 content-start gap-3 lg:content-stretch lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]"
    >
      <section className="flex min-w-0 flex-col gap-6 rounded-md border border-border bg-card p-4 sm:p-6">
        <div className="flex flex-col gap-6">{children}</div>
        <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4">{footer}</div>
      </section>

      <div className="relative order-first h-32 min-w-0 overflow-hidden rounded-md border border-border bg-card sm:h-44 lg:order-last lg:h-auto lg:min-h-96">
        <ShaderBackground piece={piece} speed={artSpeed} />
        {caption ? (
          <p className="absolute bottom-3 left-3 hidden rounded-sm border border-border bg-background/90 px-2 py-1 font-mono text-xs text-muted-foreground sm:block">
            {caption}
          </p>
        ) : null}
      </div>
    </m.div>
  );
}

export function SetupField({ label, hint, children }) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
        {hint ? <p className="hidden text-xs text-muted-foreground sm:block">{hint}</p> : null}
      </div>
      {children}
    </div>
  );
}
