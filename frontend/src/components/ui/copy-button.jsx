import { useEffect, useRef, useState } from "react";
import { Copy01Icon, Tick02Icon } from "hugeicons-react";
import { Key } from "@/components/ui/key";
import { useDevice } from "@/hooks/useDevice";
import { useSound } from "@/lib/sound";
import { errorSound } from "@/lib/sounds/error";
import { successSound } from "@/lib/sounds/success";
import { cn } from "@/lib/utils";
import "@/race/button.css";

const SAYS = { copied: "Copied", shared: "Shared", failed: "Could not copy" };
const SAY_MS = 2000;

/**
 * Copies or shares something, and says how that went on the button itself. `run` resolves to
 * "copied", "shared" or null. `what` is "image" or "the link", or put a label of your own in it.
 * `quiet` is for a row of small ones.
 */
export function CopyButton({ run, k, main, quiet, what, icon = <Copy01Icon size={18} />, className, children }) {
  const verb = useDevice() === "thumbs" ? "Send" : "Copy"; // a phone opens its share sheet
  const [state, setState] = useState("idle");
  const good = useSound(successSound);
  const bad = useSound(errorSound);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const press = async () => {
    if (state === "busy") return;
    clearTimeout(timer.current);
    setState("busy");
    const result = await run().catch((error) => {
      console.error("Copying failed:", error);
      return "failed";
    });
    if (!result) return setState("idle"); // they closed the share sheet
    (result === "failed" ? bad : good)();
    setState(result);
    timer.current = setTimeout(() => setState("idle"), SAY_MS);
  };
  const said = SAYS[state];
  return (
    <button type="button" className={cn(quiet ? "race-quiet" : "race-btn", "copy-btn", className)} data-quiet={main || quiet ? undefined : true} data-state={state} onClick={press}>
      {/* both labels are always there, so the button never changes size */}
      <span className="copy-label" aria-hidden={said ? true : undefined}>{icon}{children ?? `${verb} ${what}`}{k ? <Key k={k} /> : null}</span>
      <span className="copy-said" role="status">{said ? <>{state === "failed" ? null : <Tick02Icon size={18} />}{said}</> : null}</span>
    </button>
  );
}
