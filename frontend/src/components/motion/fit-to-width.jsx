import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Scales a fixed-width child down (never up) to fit its container, and reserves the scaled height
 * so content below doesn't jump. For wide decorative pieces like the hero keyboard.
 */
export function FitToWidth({ children, className }) {
  const outerRef = useRef(null);
  const innerRef = useRef(null);
  const [fit, setFit] = useState({ scale: 1, height: null });

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return undefined;
    const measure = () => {
      const natural = inner.scrollWidth;
      const scale = natural > 0 ? Math.min(1, outer.clientWidth / natural) : 1;
      const height = inner.offsetHeight * scale;
      setFit((prev) => (prev.scale === scale && prev.height === height ? prev : { scale, height }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  return (
    // overflow-x-clip: a transform doesn't shrink the layout box, so the unscaled width would scroll
    <div ref={outerRef} className={cn("overflow-x-clip", className)} style={{ height: fit.height ?? undefined }}>
      <div
        ref={innerRef}
        className={cn("w-max", fit.scale < 1 ? "origin-top-left" : "mx-auto")}
        style={{ transform: fit.scale < 1 ? `scale(${fit.scale})` : undefined }}
      >
        {children}
      </div>
    </div>
  );
}
