import { useState } from "react";
import { Choices } from "@/components/ui/choices";
import { useDevice } from "@/hooks/useDevice";
import { usePreferences } from "@/hooks/usePreferences";
import { setPreferences } from "@/lib/player-preferences";
import { cn } from "@/lib/utils";
import { LookPreview } from "./LookPreview";
import { LOOKS } from "./looks";

/** The ways a race can look, to pick one. The one under the pointer runs; on a phone, the one you picked. */
export function LookChoices({ className }) {
  const { raceLook } = usePreferences();
  const thumbs = useDevice() === "thumbs";
  const [over, setOver] = useState(null);
  return (
    <Choices label="Race look" options={Object.keys(LOOKS)} value={raceLook} onChange={(look) => setPreferences({ raceLook: look })} className={cn("grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4", className)}>
      {(look, props) => (
        <button
          key={look}
          {...props}
          onPointerEnter={() => setOver(look)}
          onPointerLeave={() => setOver(null)}
          onFocus={() => setOver(look)}
          onBlur={() => setOver(null)}
          className="group flex min-w-0 items-center rounded-xl sm:flex-col sm:items-stretch bg-foreground/8 p-2 text-left outline-none transition-[background-color,scale] duration-150 ease-out hover:bg-foreground/12 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring active:scale-[0.99] aria-checked:bg-primary aria-checked:text-primary-foreground"
        >
          <LookPreview look={look} rival="typiks" playing={thumbs ? look === raceLook : look === over} className="max-sm:w-2/5 lg:aspect-auto lg:min-h-0 lg:flex-1" />
          <span className="block px-2 max-sm:flex-1 max-sm:pl-3 sm:pb-1.5 sm:pt-3">
            <span className="block text-lg font-medium leading-tight">{LOOKS[look].name}</span>
            <span className="block text-pretty opacity-75">{LOOKS[look].about}</span>
          </span>
        </button>
      )}
    </Choices>
  );
}
