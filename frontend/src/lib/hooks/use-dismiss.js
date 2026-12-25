"use client";;
import { useEffect, useLayoutEffect, useRef } from "react";
import { inLayerAbove, inOtherLayer, openLayer, ownsEscape } from "@/lib/layers";

// preventDefault on pointerdown does not suppress the click that follows, so
// consuming a gesture means swallowing that click itself. The swallower
// deliberately outlives the effect that installed it - the dismissal it
// belongs to has already unmounted or re-rendered by the time the click lands.
// It releases on that click, or on the next gesture if the pointer is dragged
// away and no click ever arrives, so it can never eat a later one. A keydown
// releases it too: a gesture that ends with neither a click nor a cancel would
// otherwise leave it armed, and the click Enter synthesizes on some focused
// control is not the one this dismissal was owed.
function consumeActivation(source) {
  const swallow = (event) => {
    event.preventDefault();
    event.stopPropagation();
    release();
  };
  const restart = (event) => {
    if (event !== source) release();
  };
  const release = () => {
    window.removeEventListener("click", swallow, true);
    window.removeEventListener("pointerdown", restart, true);
    window.removeEventListener("pointercancel", restart, true);
    window.removeEventListener("keydown", release, true);
  };
  window.addEventListener("click", swallow, true);
  window.addEventListener("pointerdown", restart, true);
  window.addEventListener("pointercancel", restart, true);
  window.addEventListener("keydown", release, true);
}

/**
 * Close an open overlay on Escape or a pointerdown outside `ref`. Pass `null`
 * for `ref` when what counts as inside isn't one element, and say so with
 * `ignore` instead.
 *
 * The pointerdown listener is capture-phase: a bubble-phase one is blinded by
 * any handler in between that stops propagation, and an overlay cannot know
 * what it is layered over.
 *
 * Each open dismissal is a layer in `lib/layers.ts`, so only the innermost
 * open overlay answers Escape (a menu inside a drawer closes, the drawer
 * stays), and a drawer's focus trap leaves focus in a menu it portaled out.
 * Pass `layerRef` when other overlays should recognize a different boundary.
 * The hook still uses `ref` and `ignore` for its own dismissal checks.
 */
export function useDismiss(
  open,
  onDismiss,
  ref,
  {
    behavior = "pass-through",
    escape: dismissOnEscape = true,
    focusOutside = false,
    outsidePress = true,
    ignore,
    layerRef
  } = {},
) {
  // Read through refs, so a callback rebuilt each render neither re-binds the
  // listeners nor moves this layer to the top of the stack.
  const dismissRef = useRef(onDismiss);
  const ignoreRef = useRef(ignore);
  useLayoutEffect(() => {
    dismissRef.current = onDismiss;
    ignoreRef.current = ignore;
  });

  useEffect(() => {
    if (!open) return;
    const inside = (target) =>
      Boolean(ref?.current?.contains(target)) ||
      (target instanceof Element && Boolean(ignoreRef.current?.(target)));
    const layer = {
      contains: layerRef
        ? (target) => Boolean(layerRef.current?.contains(target))
        : inside,
      escape: dismissOnEscape,
    };
    const closeLayer = openLayer(layer);
    const onKey = (event) => {
      if (!dismissOnEscape || event.key !== "Escape" || !ownsEscape(layer, event)) return;
      event.preventDefault();
      dismissRef.current("escape");
    };
    const onPointer = (event) => {
      const target = event.target;
      if (!target || inside(target)) return;
      // A press in an overlay opened on top of this one (a tooltip or menu
      // portaled to the body) belongs to that overlay, not outside this one.
      if (inLayerAbove(layer, target)) return;
      // Outside this overlay, but inside another open one: the gesture is
      // that overlay's to answer, and swallowing its click from behind would
      // cost the user the control they actually aimed at.
      if (behavior === "consume" && !inOtherLayer(layer, target, { traps: false })) {
        consumeActivation(event);
      }
      dismissRef.current("pointer");
    };
    const onFocus = (event) => {
      const target = event.target;
      if (target instanceof Node && !inside(target)) dismissRef.current("focus");
    };
    window.addEventListener("keydown", onKey);
    if (outsidePress) window.addEventListener("pointerdown", onPointer, true);
    if (focusOutside) window.addEventListener("focusin", onFocus);
    return () => {
      closeLayer();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("focusin", onFocus);
    };
  }, [open, ref, behavior, dismissOnEscape, focusOutside, outsidePress, layerRef]);
}
