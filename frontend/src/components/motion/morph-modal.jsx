import { cloneElement, createContext, useContext, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Cancel01Icon } from "hugeicons-react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { EASE_OUT } from "@/lib/ease";
import { useFocusTrap } from "@/lib/hooks/use-focus-trap";
import { PresenceGate } from "@/lib/presence-gate";
import { useScrollLock } from "@/lib/scroll-lock";
import { cn } from "@/lib/utils";

const MorphContext = createContext(null);

const MOVE = [0.32, 0.72, 0, 1];
const OPEN = { duration: 0.42, ease: MOVE };
const CLOSE = { duration: 0.28, ease: MOVE }; // going back is faster: they are done with it
const WHOLE = { x: 0, y: 0, clipPath: "inset(calc(0% - 0px) calc(0% - 0px) round 20px)" };

/** Where the dialog has to be, and what may be seen of it, to look like this button. It sits in the middle of the screen. */
function looksLike(button) {
  const { left, top, width, height } = button.getBoundingClientRect();
  const { borderTopLeftRadius, backgroundColor } = getComputedStyle(button);
  return {
    color: backgroundColor,
    shape: {
      x: left + width / 2 - window.innerWidth / 2,
      y: top + height / 2 - window.innerHeight / 2,
      clipPath: `inset(calc(50% - ${height / 2}px) calc(50% - ${width / 2}px) round ${parseFloat(borderTopLeftRadius) || 0}px)`,
    },
  };
}

/** A dialog that grows out of the button that opens it, and goes back into it. */
export function MorphModal({ children }) {
  const contentId = useId();
  const trigger = useRef(null);
  const [from, setFrom] = useState(null); // what the button looked like; null when closed
  const value = useMemo(() => ({ contentId, trigger, from, open: () => setFrom(looksLike(trigger.current)), close: () => setFrom(null) }), [contentId, from]);
  return <MorphContext.Provider value={value}>{children}</MorphContext.Provider>;
}

/** The button it grows out of. */
export function MorphModalTrigger({ children }) {
  const { contentId, trigger, from, open } = useContext(MorphContext);
  return cloneElement(children, {
    ref: trigger,
    onClick: open,
    style: from ? { opacity: 0 } : undefined, // it is the dialog now
    "aria-haspopup": "dialog",
    "aria-expanded": Boolean(from),
    "aria-controls": from ? contentId : undefined,
  });
}

/** Closes it, after whatever the button does itself. */
export function MorphModalClose({ children }) {
  const { close } = useContext(MorphContext);
  return cloneElement(children, {
    onClick: (event) => {
      children.props.onClick?.(event);
      close();
    },
  });
}

function Panel({ from, gate, label, closeButton, className, children }) {
  const { contentId, close } = useContext(MorphContext);
  const reduce = useReducedMotion();
  const panel = useRef(null);
  useFocusTrap(!gate.inert, panel, { onEscape: close });
  const { shape, color } = from;
  return (
    <m.div
      ref={panel}
      id={contentId}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      initial={reduce ? { opacity: 0 } : shape}
      animate={reduce ? { opacity: 1 } : WHOLE}
      exit={reduce ? { opacity: 0 } : { ...shape, transition: CLOSE }}
      {...gate}
      transition={reduce ? { duration: 0.14 } : OPEN}
      className={cn("relative w-full max-w-[26rem] overflow-hidden rounded-3xl bg-card outline-none will-change-[clip-path,transform]", className)}
    >
      <m.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.22, delay: reduce ? 0 : 0.12, ease: EASE_OUT } }} exit={{ opacity: 0, transition: { duration: 0.14 } }}>
        {children}
        {closeButton ? (
          <button type="button" aria-label="Close" onClick={close} className="absolute right-4 top-4 grid size-10 place-items-center rounded-xl bg-foreground/5 text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
            <Cancel01Icon size={16} aria-hidden="true" />
          </button>
        ) : null}
      </m.div>
      {/* the button's own colour, which fades into the dialog's */}
      {reduce ? null : <m.span aria-hidden="true" initial={{ opacity: 1 }} animate={{ opacity: 0 }} exit={{ opacity: 1 }} transition={{ duration: 0.2, ease: "linear" }} style={{ backgroundColor: color }} className="pointer-events-none absolute inset-0" />}
    </m.div>
  );
}

export function MorphModalContent({ label, closeButton = false, className, children }) {
  const { from, close } = useContext(MorphContext);
  useScrollLock(Boolean(from));
  return createPortal(
    <AnimatePresence>
      {from ? (
        <PresenceGate>
          {({ gate }) => (
            <>
              <m.div aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }} transition={{ duration: 0.28, ease: EASE_OUT }} {...gate} onClick={close} className="fixed inset-0 z-[100] bg-background/70" />
              <div className="pointer-events-none fixed inset-0 z-[100] grid place-items-center p-4">
                <Panel from={from} gate={gate} label={label} closeButton={closeButton} className={cn("max-h-full overflow-y-auto", className)}>{children}</Panel>
              </div>
            </>
          )}
        </PresenceGate>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
