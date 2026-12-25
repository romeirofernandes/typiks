import React from "react";
import { m } from "framer-motion";
import { enterAt } from "@/lib/ease";
import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { DotLoader } from "@/components/ui/dot-loader";
import { ArrowRight01Icon } from "hugeicons-react";

const WaitingRoom = () => {
  const navigate = useNavigate();

  return (
    <div className="flex h-full min-h-[60vh] items-center justify-center p-4">
      <m.div {...enterAt(0)} className="w-full max-w-md overflow-hidden rounded-md border border-border bg-card">
        <div className="border-b border-border px-5 py-4">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Ranked</p>
          <h1 className="mt-1 font-sans text-xl font-semibold">Preparing your match</h1>
          <p className="mt-1 text-sm text-muted-foreground">Setting up the arena…</p>
        </div>

        <div className="flex flex-col items-center gap-5 px-5 py-8">
          <DotLoader
            duration={100}
            className="scale-150"
            dotClassName="bg-muted-foreground/30 [&.active]:bg-primary"
          />
          <div className="w-full max-w-[200px] space-y-2 text-center">
            <p className="tabular-nums text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Entering room</p>
            {/* constant progress, so linear */}
            <div className="h-1 overflow-hidden rounded-full bg-muted">
              <m.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 2, ease: "linear" }}
                className="h-full w-full origin-left bg-primary"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-border p-4">
          <Button
            className="h-11 w-full gap-2"
            onClick={() => navigate("/game", { state: { fromDashboard: true } })}
          >
            Enter game
            <ArrowRight01Icon className="h-4 w-4" />
          </Button>
        </div>
      </m.div>
    </div>
  );
};

export default WaitingRoom;
