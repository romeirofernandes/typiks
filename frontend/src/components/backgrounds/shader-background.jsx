import { useEffect, useRef, useState } from "react";
import { createShaderPlayer } from "@/lib/shader-engine";
import { cn } from "@/lib/utils";

/**
 * Fills its nearest positioned parent with a shader piece. Decorative, hidden from assistive tech.
 * `piece` must be referentially stable (memoise it); a new piece starts a new player.
 * Without WebGL2 it falls back to the piece's field colour.
 */
export function ShaderBackground({ piece, animate = true, speed = 1, className, style }) {
  const hostRef = useRef(null);
  const playerRef = useRef(null);
  const [failedPiece, setFailedPiece] = useState(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    // Each player gets its own canvas: a WebGL context that was lost (destroy, or StrictMode's
    // mount/unmount/mount) can never be drawn to again.
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    host.appendChild(canvas);
    const player = createShaderPlayer(canvas, piece, {
      animate,
      speed,
      onFail: () => {
        canvas.remove();
        setFailedPiece(piece);
      },
    });
    playerRef.current = player;
    return () => {
      player.destroy();
      canvas.remove();
      playerRef.current = null;
    };
    // animate/speed reach the running player below without a remount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [piece]);

  useEffect(() => {
    playerRef.current?.set({ animate, speed });
  }, [animate, speed]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      data-failed={failedPiece === piece ? "" : undefined}
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
      style={{ backgroundColor: piece.stops[0], ...style }}
    />
  );
}
