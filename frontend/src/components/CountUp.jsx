import { animate, useInView } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { EASE_OUT } from '@/lib/ease';

const format = (value, separator) => {
  const int = Math.round(value).toString();
  return separator ? int.replace(/\B(?=(\d{3})+(?!\d))/g, separator) : int;
};

// Landing stat counter. Counts up once it scrolls into view, writing straight
// to the text node (no re-render per frame). An invisible copy of the final
// number holds the width, so the sentence around it never shifts while it counts.
export default function CountUp({ to, from = 0, duration = 1.5, separator = '', className = '' }) {
  const ref = useRef(null);
  const textRef = useRef(null);
  const valueRef = useRef(from);
  const inView = useInView(ref, { once: true });

  useEffect(() => {
    if (!inView || !textRef.current) return undefined;
    const node = textRef.current;
    const write = (value) => {
      valueRef.current = value;
      node.textContent = format(value, separator);
    };
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      write(to);
      return undefined;
    }
    // a later `to` (stats refetch) carries on from wherever the count is now
    const controls = animate(valueRef.current, to, { duration, ease: EASE_OUT, onUpdate: write });
    return () => controls.stop();
  }, [inView, to, duration, separator]);

  const finalText = format(to, separator);

  return (
    <span ref={ref} className={`relative inline-block tabular-nums ${className}`}>
      <span className="invisible" aria-hidden="true">{finalText}</span>
      <span ref={textRef} className="absolute inset-0 text-right" aria-hidden="true">
        {format(from, separator)}
      </span>
      <span className="sr-only">{finalText}</span>
    </span>
  );
}
