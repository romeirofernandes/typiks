// Segmented control with a shared-layout pill: the selected fill is one
// `layoutId` element that glides to the picked segment, the same idea as
// beui.dev's shared-layout-bg (components/motion/shared-layout-bg.jsx here),
// cut down to a radio group. Pill is the brand fill, ink text sits on top.
// Keyboard: arrows move + select, like a native radio group. `k` is a key that goes to the next one from anywhere.
import { m, useReducedMotion } from "motion/react";
import { useId, useRef } from "react";
import { Key } from "@/components/ui/key";
import { SPRING_LAYOUT } from "@/lib/ease";
import { cn } from "@/lib/utils";

export function SegmentedControl({
  value,
  onChange,
  options,
  className,
  segmentClassName,
  disabled = false,
  k,
  "aria-label": ariaLabel,
}) {
  const uid = useId();
  const reduce = useReducedMotion();
  const refs = useRef([]);
  const activeIndex = Math.max(0, options.findIndex((option) => option.value === value));

  const handleKeyDown = (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (activeIndex + step + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      data-hot={k ? true : undefined}
      onKeyDown={handleKeyDown}
      className={cn(
        "relative flex gap-1 rounded-xl bg-foreground/8 p-1",
        disabled && "pointer-events-none opacity-60",
        className
      )}
    >
      {options.map((option, index) => {
        const selected = index === activeIndex;
        return (
          <button
            key={option.value}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative isolate flex h-10 min-w-0 flex-1 basis-0 items-center justify-center gap-1.5 rounded-sm px-3 font-medium outline-none transition-[color,scale] duration-150 ease-out active:scale-[0.97]",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50",
              selected ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              segmentClassName
            )}
          >
            {selected ? (
              <m.span
                layoutId={`segment-${uid}`}
                transition={reduce ? { duration: 0 } : SPRING_LAYOUT}
                className="absolute inset-0 -z-10 rounded-sm bg-primary"
              />
            ) : null}
            <span className="truncate">{option.label}</span>
            {option.hint ? (
              <span className={cn("hidden text-[11px] font-normal sm:inline", selected ? "text-primary-foreground/70" : "text-muted-foreground/80")}>
                {option.hint}
              </span>
            ) : null}
          </button>
        );
      })}
      {k ? <span className="grid w-8 place-items-center text-foreground/75 pointer-coarse:hidden"><Key k={k} /></span> : null}
    </div>
  );
}
