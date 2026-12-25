/** Points a callback or object ref at `value`. */
export function assignRef(ref, value) {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
}

/** One callback ref that sets every ref it is given. */
export function mergeRefs(...refs) {
  return (node) => {
    for (const ref of refs) assignRef(ref, node);
  };
}
