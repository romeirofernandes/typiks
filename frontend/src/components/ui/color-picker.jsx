import { Choices } from "@/components/ui/choices";
import { usePreferences } from "@/hooks/usePreferences";
import { ACCENTS } from "@/lib/accents";
import { setPreferences } from "@/lib/player-preferences";
import { cn } from "@/lib/utils";

/** Your color, as dots. The size of a dot is `--dot`. */
export function ColorPicker({ className }) {
  const { accent } = usePreferences();
  return (
    <Choices label="Your color" options={Object.keys(ACCENTS)} value={accent} onChange={(next) => setPreferences({ accent: next })} className={cn("flex", className)}>
      {(option, props) => (
        <button key={option} {...props} aria-label={ACCENTS[option].name} title={ACCENTS[option].name} style={{ "--swatch": ACCENTS[option].color }} className="group grid h-11 w-[calc(var(--dot)+0.875rem)] place-items-center rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-ring">
          <span className="size-(--dot) rounded-full bg-(--swatch) transition-[scale,box-shadow] duration-150 ease-out group-hover:scale-110 group-active:scale-95 group-aria-checked:shadow-[0_0_0_3px_var(--background),0_0_0_5px_var(--swatch)]" />
        </button>
      )}
    </Choices>
  );
}
