"use client";;
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { nextToastId, trackPromise, upsertToast } from "./toast-store";

/**
 * Toast state for one `AnimatedToastStack` you render yourself. The stack runs
 * the countdowns; this holds the list. For a global `toast()` call, render
 * `<Toaster />` instead.
 */
export function useAnimatedToastStack({
  initialToasts = [],
  defaultDuration = 4000,
  limit
} = {}) {
  const [toasts, setToasts] = useState(() =>
    initialToasts.reduce(
      (list, toast) => upsertToast(list, { duration: defaultDuration, ...toast }, limit),
      []
    ));
  const options = useRef({ defaultDuration, limit });
  useLayoutEffect(() => {
    options.current = { defaultDuration, limit };
  });

  /** Add a toast, or update the one with the same `id`. Returns its id. */
  const showToast = useCallback((input) => {
    const { defaultDuration: duration, limit: max } = options.current;
    const id = input.id ?? nextToastId();
    setToasts((current) => {
      const exists = current.some((toast) => toast.id === id);
      return upsertToast(current, exists ? { ...input, id } : { duration, ...input, id }, max);
    });
    return id;
  }, []);

  /** Change a toast in place. A new `duration` restarts its countdown. */
  const updateToast = useCallback((id, patch) => {
    setToasts((current) =>
      current.some((toast) => toast.id === id)
        ? upsertToast(current, { ...(patch), id })
        : current,
    );
  }, []);

  /** Remove one toast. */
  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  /** Remove every toast. */
  const clearToasts = useCallback(() => setToasts([]), []);

  /** Loading while the promise runs, then success or error. */
  const promise = useCallback(
    (work, promiseOptions) => trackPromise(work, promiseOptions, { upsert: showToast, dismiss: dismissToast }),
    [showToast, dismissToast],
  );

  return useMemo(
    () => ({ toasts, showToast, updateToast, dismissToast, clearToasts, setToasts, promise }),
    [toasts, showToast, updateToast, dismissToast, clearToasts, promise],
  );
}
